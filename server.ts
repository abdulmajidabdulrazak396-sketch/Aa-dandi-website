import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CategoryRecord,
  ContactMessageStatus,
  CustomerRecord,
  ExpenseCategory,
  ExpenseRecord,
  OrderLineItem,
  OrderRecord,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  ProductRecord,
  PurchaseLineItem,
  PurchaseRecord,
  PurchaseStatus,
  SaleRecord,
  StockMovementType,
  SupplierRecord,
  UserRole,
  UserStatus,
} from './src/types/store.ts';
import {
  computePriceLabel,
  computeProductAvailability,
  generateId,
  getAdminWorkspacePayload,
  getPublicStorePayload,
  readDb,
  writeDb,
} from './server/db.ts';
import {
  type AuthenticatedRequest,
  requireAdminAuth,
  requirePermission,
  requireSuperAdmin,
  verifyOwnerInitializationRequest,
} from './server/auth.ts';

const PORT = 3000;
const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function cleanString(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

function cleanPositiveInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function isSafeImagePath(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Public Storefront APIs
// ---------------------------------------------------------------------------

app.get('/api/store/public', (_req, res) => {
  res.json(getPublicStorePayload());
});

app.post('/api/public/orders', (req, res) => {
  const customerName = cleanString(req.body?.customerName, 120);
  const customerPhone = cleanString(req.body?.customerPhone, 40);
  const customerEmail = cleanString(req.body?.customerEmail, 160);
  const deliveryLocation = cleanString(req.body?.deliveryLocation, 240);
  const notes = cleanString(req.body?.notes, 500);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!customerName || !customerPhone || !deliveryLocation || rawItems.length === 0) {
    res.status(400).json({
      error: 'Customer name, phone number, delivery location, and at least one item are required.',
    });
    return;
  }

  const db = readDb();
  const orderItems: OrderLineItem[] = [];
  let totalAmount = 0;

  for (const raw of rawItems.slice(0, 50)) {
    const productId = cleanString(raw?.productId, 80);
    const option = cleanString(raw?.option, 160) || 'Standard';
    const quantity = Math.max(1, Math.min(999, cleanPositiveInt(raw?.quantity, 1)));
    const foundProduct = db.products.find((p) => p.id === productId);
    const productName = foundProduct?.name ?? cleanString(raw?.productName, 140);
    if (!productName) continue;
    const unitPrice =
      foundProduct?.showPriceOnWebsite && typeof foundProduct.sellingPrice === 'number'
        ? foundProduct.sellingPrice
        : 0;
    totalAmount += unitPrice * quantity;
    orderItems.push({
      productId: foundProduct?.id ?? productId,
      productName,
      option,
      quantity,
      unitPrice,
    });
  }

  if (orderItems.length === 0) {
    res.status(400).json({ error: 'No valid products found in order.' });
    return;
  }

  const now = new Date().toISOString();
  const normalizedPhone = customerPhone.replace(/\s+/g, '');
  let existingCustomer = db.customers.find(
    (c) => c.phone.replace(/\s+/g, '') === normalizedPhone
  );

  if (!existingCustomer) {
    existingCustomer = {
      id: generateId('cust'),
      fullName: customerName,
      phone: customerPhone,
      email: customerEmail || undefined,
      address: deliveryLocation,
      totalOrders: 1,
      totalSpent: totalAmount,
      createdAt: now,
      updatedAt: now,
    };
    db.customers.push(existingCustomer);
  } else {
    existingCustomer.fullName = customerName;
    if (customerEmail) existingCustomer.email = customerEmail;
    if (deliveryLocation) existingCustomer.address = deliveryLocation;
    existingCustomer.totalOrders += 1;
    existingCustomer.totalSpent += totalAmount;
    existingCustomer.updatedAt = now;
  }

  const orderNumber = `ORD-${db.counters.orderSeq++}`;
  const order: OrderRecord = {
    id: generateId('ord'),
    orderNumber,
    source: 'Website',
    customerId: existingCustomer.id,
    customerName,
    customerPhone,
    customerEmail: customerEmail || undefined,
    deliveryLocation,
    notes: notes || undefined,
    items: orderItems,
    totalAmount,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  db.orders.push(order);
  writeDb(db);
  res.status(201).json({ order });
});

app.post('/api/public/contact-messages', (req, res) => {
  const fullName = cleanString(req.body?.fullName, 120);
  const emailAddress = cleanString(req.body?.emailAddress, 160);
  const phoneNumber = cleanString(req.body?.phoneNumber, 40);
  const subject = cleanString(req.body?.subject, 160);
  const message = cleanString(req.body?.message, 2000);

  if (!fullName || !emailAddress || !phoneNumber || !subject || !message) {
    res.status(400).json({ error: 'All contact form fields are required.' });
    return;
  }

  const db = readDb();
  const record = {
    id: generateId('msg'),
    fullName,
    emailAddress,
    phoneNumber,
    subject,
    message,
    status: 'New' as ContactMessageStatus,
    createdAt: new Date().toISOString(),
  };

  db.contactMessages.push(record);
  writeDb(db);
  res.status(201).json({ messageRecord: record });
});

app.post('/api/auth/verify-owner-init', async (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const result = await verifyOwnerInitializationRequest(
    email,
    req.headers.authorization
  );
  if (!result.authorized) {
    res.status(403).json({
      authorized: false,
      error:
        result.error ||
        'Public registration is disabled. Only the designated store owner email can initialize the first administrator account.',
    });
    return;
  }
  res.json({ authorized: true });
});

// ---------------------------------------------------------------------------
// Protected Admin Workspace APIs (Protected by Firebase Auth + Firestore RBAC)
// ---------------------------------------------------------------------------

app.get('/api/admin/session', requireAdminAuth, (req: AuthenticatedRequest, res) => {
  res.json({ session: req.adminSession });
});

app.get('/api/admin/workspace', requireAdminAuth, (req: AuthenticatedRequest, res) => {
  const payload = getAdminWorkspacePayload();
  const session = req.adminSession;
  if (!session?.isPrimarySuperAdmin) {
    const perms = new Set(session?.permissions ?? []);
    res.json({
      ...payload,
      settings: {
        ...payload.settings,
        officialEmail: '',
      },
      expenses: perms.has('expenses') || perms.has('reports') ? payload.expenses : [],
      users: [],
    });
    return;
  }
  res.json(payload);
});

// 1. Products CRUD
app.post('/api/admin/products', requireAdminAuth, requirePermission('products'), (req, res) => {
  const name = cleanString(req.body?.name, 140);
  const group = cleanString(req.body?.group, 80);
  const categoryLabel = cleanString(req.body?.categoryLabel, 80) || group;
  const sku = cleanString(req.body?.sku, 40) || `AAD-${Date.now().toString().slice(-5)}`;
  const shortDescription = cleanString(req.body?.shortDescription, 240);
  const detailedDescription = cleanString(req.body?.detailedDescription, 1200);
  const costPrice = cleanOptionalNumber(req.body?.costPrice) ?? 0;
  const sellingPrice = cleanOptionalNumber(req.body?.sellingPrice);
  const showPriceOnWebsite = Boolean(req.body?.showPriceOnWebsite);
  const stockQty = cleanPositiveInt(req.body?.stockQty, 0);
  const lowStockThreshold = Math.max(1, cleanPositiveInt(req.body?.lowStockThreshold, 5));
  const imageSrc = cleanString(req.body?.imageSrc, 500);
  const illustrationKind = req.body?.illustrationKind;
  const options = Array.isArray(req.body?.options)
    ? req.body.options
        .map((o: unknown) => cleanString(o, 80))
        .filter(Boolean)
        .slice(0, 12)
    : ['Standard'];
  const supplierId = cleanString(req.body?.supplierId, 80) || undefined;
  const isActive = req.body?.isActive !== false;

  if (!name || !group) {
    res.status(400).json({ error: 'Product name and category are required.' });
    return;
  }
  if (!isSafeImagePath(imageSrc)) {
    res.status(400).json({ error: 'Image URL must use https:// or a local asset path.' });
    return;
  }

  const db = readDb();
  const id = generateId('prod');
  const now = new Date().toISOString();

  const newProduct: ProductRecord = {
    id,
    sku,
    name,
    categoryLabel,
    group,
    shortDescription: shortDescription || `${name} available at A.A Dandi Nigerian Limited.`,
    detailedDescription:
      detailedDescription ||
      shortDescription ||
      `${name} available in stock at Kanti, Kazaure.`,
    costPrice,
    sellingPrice,
    showPriceOnWebsite,
    priceLabel: 'Contact for Price',
    stockQty,
    lowStockThreshold,
    availability: 'In Stock',
    imageSrc: imageSrc || undefined,
    illustrationKind:
      illustrationKind === 'speaker' ||
      illustrationKind === 'storage' ||
      illustrationKind === 'protection'
        ? illustrationKind
        : undefined,
    options: options.length > 0 ? options : ['Standard'],
    whatsappQueryTopic: name,
    supplierId,
    isActive,
    updatedAt: now,
  };

  newProduct.availability = computeProductAvailability(newProduct);
  newProduct.priceLabel = computePriceLabel(newProduct, db.settings.currencySymbol);

  db.products.unshift(newProduct);
  writeDb(db);
  res.status(201).json({ product: newProduct });
});

app.put('/api/admin/products/:id', requireAdminAuth, requirePermission('products'), (req, res) => {
  const db = readDb();
  const index = db.products.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const existing = db.products[index];
  const imageSrc =
    req.body?.imageSrc !== undefined
      ? cleanString(req.body.imageSrc, 500)
      : existing.imageSrc ?? '';

  if (!isSafeImagePath(imageSrc)) {
    res.status(400).json({ error: 'Image URL must use https:// or a local asset path.' });
    return;
  }

  const updated: ProductRecord = {
    ...existing,
    sku: cleanString(req.body?.sku, 40) || existing.sku,
    name: cleanString(req.body?.name, 140) || existing.name,
    categoryLabel: cleanString(req.body?.categoryLabel, 80) || existing.categoryLabel,
    group: cleanString(req.body?.group, 80) || existing.group,
    shortDescription:
      req.body?.shortDescription !== undefined
        ? cleanString(req.body.shortDescription, 240)
        : existing.shortDescription,
    detailedDescription:
      req.body?.detailedDescription !== undefined
        ? cleanString(req.body.detailedDescription, 1200)
        : existing.detailedDescription,
    costPrice:
      req.body?.costPrice !== undefined
        ? cleanOptionalNumber(req.body.costPrice) ?? 0
        : existing.costPrice,
    sellingPrice:
      req.body?.sellingPrice !== undefined
        ? cleanOptionalNumber(req.body.sellingPrice)
        : existing.sellingPrice,
    showPriceOnWebsite:
      req.body?.showPriceOnWebsite !== undefined
        ? Boolean(req.body.showPriceOnWebsite)
        : existing.showPriceOnWebsite,
    stockQty:
      req.body?.stockQty !== undefined
        ? cleanPositiveInt(req.body.stockQty, existing.stockQty)
        : existing.stockQty,
    lowStockThreshold:
      req.body?.lowStockThreshold !== undefined
        ? Math.max(1, cleanPositiveInt(req.body.lowStockThreshold, existing.lowStockThreshold))
        : existing.lowStockThreshold,
    imageSrc: imageSrc || undefined,
    options: Array.isArray(req.body?.options)
      ? req.body.options
          .map((o: unknown) => cleanString(o, 80))
          .filter(Boolean)
          .slice(0, 12)
      : existing.options,
    whatsappQueryTopic:
      cleanString(req.body?.whatsappQueryTopic, 140) ||
      cleanString(req.body?.name, 140) ||
      existing.whatsappQueryTopic,
    supplierId:
      req.body?.supplierId !== undefined
        ? cleanString(req.body.supplierId, 80) || undefined
        : existing.supplierId,
    isActive:
      req.body?.isActive !== undefined ? Boolean(req.body.isActive) : existing.isActive,
    updatedAt: new Date().toISOString(),
  };

  updated.availability = computeProductAvailability(updated);
  updated.priceLabel = computePriceLabel(updated, db.settings.currencySymbol);
  db.products[index] = updated;
  writeDb(db);
  res.json({ product: updated });
});

app.delete('/api/admin/products/:id', requireAdminAuth, requirePermission('products'), (req, res) => {
  const db = readDb();
  const initialLen = db.products.length;
  db.products = db.products.filter((p) => p.id !== req.params.id);
  if (db.products.length === initialLen) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  writeDb(db);
  res.json({ ok: true });
});

// 2. Categories CRUD
app.post('/api/admin/categories', requireAdminAuth, requirePermission('products'), (req, res) => {
  const name = cleanString(req.body?.name, 80);
  const description = cleanString(req.body?.description, 240);
  const isActive = req.body?.isActive !== false;

  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }

  const db = readDb();
  if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'A category with this name already exists.' });
    return;
  }

  const category: CategoryRecord = {
    id: generateId('cat'),
    name,
    description,
    isActive,
    sortOrder: db.categories.length + 1,
    createdAt: new Date().toISOString(),
  };
  db.categories.push(category);
  writeDb(db);
  res.status(201).json({ category });
});

app.put('/api/admin/categories/:id', requireAdminAuth, requirePermission('products'), (req, res) => {
  const db = readDb();
  const category = db.categories.find((c) => c.id === req.params.id);
  if (!category) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  const prevName = category.name;
  const nextName = cleanString(req.body?.name, 80) || prevName;
  category.name = nextName;
  if (req.body?.description !== undefined) {
    category.description = cleanString(req.body.description, 240);
  }
  if (req.body?.isActive !== undefined) {
    category.isActive = Boolean(req.body.isActive);
  }

  // Cascade category rename to products
  if (nextName !== prevName) {
    for (const product of db.products) {
      if (product.group === prevName) {
        product.group = nextName;
      }
    }
  }

  writeDb(db);
  res.json({ category });
});

app.delete('/api/admin/categories/:id', requireAdminAuth, requirePermission('products'), (req, res) => {
  const db = readDb();
  const category = db.categories.find((c) => c.id === req.params.id);
  if (!category) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const hasProducts = db.products.some((p) => p.group === category.name);
  if (hasProducts) {
    res.status(409).json({
      error: 'Reassign or delete products in this category before deleting it.',
    });
    return;
  }
  db.categories = db.categories.filter((c) => c.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// 3. Orders CRUD
app.post('/api/admin/orders', requireAdminAuth, requirePermission('orders'), (req, res) => {
  const customerName = cleanString(req.body?.customerName, 120);
  const customerPhone = cleanString(req.body?.customerPhone, 40);
  const deliveryLocation = cleanString(req.body?.deliveryLocation, 240);
  const source = (cleanString(req.body?.source, 30) || 'Walk-in') as OrderSource;
  const notes = cleanString(req.body?.notes, 500);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!customerName || !customerPhone || rawItems.length === 0) {
    res.status(400).json({ error: 'Customer name, phone, and at least one item are required.' });
    return;
  }

  const db = readDb();
  const items: OrderLineItem[] = [];
  let totalAmount = 0;

  for (const raw of rawItems) {
    const product = db.products.find((p) => p.id === cleanString(raw?.productId, 80));
    const quantity = Math.max(1, cleanPositiveInt(raw?.quantity, 1));
    const unitPrice = cleanOptionalNumber(raw?.unitPrice) ?? product?.sellingPrice ?? 0;
    const productName = product?.name ?? cleanString(raw?.productName, 140);
    if (!productName) continue;
    totalAmount += unitPrice * quantity;
    items.push({
      productId: product?.id ?? cleanString(raw?.productId, 80),
      productName,
      option: cleanString(raw?.option, 120) || 'Standard',
      quantity,
      unitPrice,
    });
  }

  const now = new Date().toISOString();
  const order: OrderRecord = {
    id: generateId('ord'),
    orderNumber: `ORD-${db.counters.orderSeq++}`,
    source,
    customerName,
    customerPhone,
    deliveryLocation: deliveryLocation || 'Store Pickup, Kazaure',
    notes: notes || undefined,
    items,
    totalAmount,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  db.orders.push(order);
  writeDb(db);
  res.status(201).json({ order });
});

app.put('/api/admin/orders/:id', requireAdminAuth, requirePermission('orders'), (req, res) => {
  const db = readDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const validStatuses: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Completed',
    'Cancelled',
  ];
  const nextStatus = cleanString(req.body?.status, 40) as OrderStatus;
  if (nextStatus && validStatuses.includes(nextStatus)) {
    order.status = nextStatus;
  }
  if (req.body?.notes !== undefined) {
    order.notes = cleanString(req.body.notes, 500) || undefined;
  }
  if (req.body?.totalAmount !== undefined) {
    order.totalAmount = cleanOptionalNumber(req.body.totalAmount) ?? order.totalAmount;
  }
  order.updatedAt = new Date().toISOString();
  writeDb(db);
  res.json({ order });
});

app.delete('/api/admin/orders/:id', requireAdminAuth, requirePermission('orders'), (req, res) => {
  const db = readDb();
  const prevLen = db.orders.length;
  db.orders = db.orders.filter((o) => o.id !== req.params.id);
  if (db.orders.length === prevLen) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  writeDb(db);
  res.json({ ok: true });
});

// Contact Messages status update
app.put('/api/admin/contact-messages/:id', requireAdminAuth, requirePermission('orders'), (req, res) => {
  const db = readDb();
  const msg = db.contactMessages.find((m) => m.id === req.params.id);
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  const status = cleanString(req.body?.status, 30) as ContactMessageStatus;
  if (status === 'New' || status === 'Replied' || status === 'Archived') {
    msg.status = status;
  }
  writeDb(db);
  res.json({ messageRecord: msg });
});

// 4. Customers CRUD
app.post('/api/admin/customers', requireAdminAuth, requirePermission('customers'), (req, res) => {
  const fullName = cleanString(req.body?.fullName, 120);
  const phone = cleanString(req.body?.phone, 40);
  const email = cleanString(req.body?.email, 160);
  const address = cleanString(req.body?.address, 240);
  const notes = cleanString(req.body?.notes, 400);

  if (!fullName || !phone) {
    res.status(400).json({ error: 'Customer name and phone number are required.' });
    return;
  }

  const db = readDb();
  const now = new Date().toISOString();
  const customer: CustomerRecord = {
    id: generateId('cust'),
    fullName,
    phone,
    email: email || undefined,
    address: address || 'Kazaure, Jigawa State',
    notes: notes || undefined,
    totalOrders: 0,
    totalSpent: 0,
    createdAt: now,
    updatedAt: now,
  };
  db.customers.push(customer);
  writeDb(db);
  res.status(201).json({ customer });
});

app.put('/api/admin/customers/:id', requireAdminAuth, requirePermission('customers'), (req, res) => {
  const db = readDb();
  const customer = db.customers.find((c) => c.id === req.params.id);
  if (!customer) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  customer.fullName = cleanString(req.body?.fullName, 120) || customer.fullName;
  customer.phone = cleanString(req.body?.phone, 40) || customer.phone;
  if (req.body?.email !== undefined) {
    customer.email = cleanString(req.body.email, 160) || undefined;
  }
  if (req.body?.address !== undefined) {
    customer.address = cleanString(req.body.address, 240) || customer.address;
  }
  if (req.body?.notes !== undefined) {
    customer.notes = cleanString(req.body.notes, 400) || undefined;
  }
  customer.updatedAt = new Date().toISOString();
  writeDb(db);
  res.json({ customer });
});

app.delete('/api/admin/customers/:id', requireAdminAuth, requirePermission('customers'), (req, res) => {
  const db = readDb();
  const prevLen = db.customers.length;
  db.customers = db.customers.filter((c) => c.id !== req.params.id);
  if (db.customers.length === prevLen) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  writeDb(db);
  res.json({ ok: true });
});

// 5. Suppliers CRUD
app.post('/api/admin/suppliers', requireAdminAuth, requirePermission('suppliers'), (req, res) => {
  const companyName = cleanString(req.body?.companyName, 140);
  const contactPerson = cleanString(req.body?.contactPerson, 120);
  const phone = cleanString(req.body?.phone, 40);
  const email = cleanString(req.body?.email, 160);
  const address = cleanString(req.body?.address, 240);
  const suppliedCategories = cleanString(req.body?.suppliedCategories, 200);
  const notes = cleanString(req.body?.notes, 400);

  if (!companyName || !phone) {
    res.status(400).json({ error: 'Supplier company name and phone are required.' });
    return;
  }

  const db = readDb();
  const supplier: SupplierRecord = {
    id: generateId('sup'),
    companyName,
    contactPerson: contactPerson || companyName,
    phone,
    email: email || undefined,
    address: address || 'Nigeria',
    suppliedCategories: suppliedCategories || 'General Phones & Accessories',
    notes: notes || undefined,
    createdAt: new Date().toISOString(),
  };
  db.suppliers.push(supplier);
  writeDb(db);
  res.status(201).json({ supplier });
});

app.put('/api/admin/suppliers/:id', requireAdminAuth, requirePermission('suppliers'), (req, res) => {
  const db = readDb();
  const supplier = db.suppliers.find((s) => s.id === req.params.id);
  if (!supplier) {
    res.status(404).json({ error: 'Supplier not found.' });
    return;
  }
  supplier.companyName = cleanString(req.body?.companyName, 140) || supplier.companyName;
  supplier.contactPerson =
    cleanString(req.body?.contactPerson, 120) || supplier.contactPerson;
  supplier.phone = cleanString(req.body?.phone, 40) || supplier.phone;
  if (req.body?.email !== undefined) {
    supplier.email = cleanString(req.body.email, 160) || undefined;
  }
  if (req.body?.address !== undefined) {
    supplier.address = cleanString(req.body.address, 240) || supplier.address;
  }
  if (req.body?.suppliedCategories !== undefined) {
    supplier.suppliedCategories =
      cleanString(req.body.suppliedCategories, 200) || supplier.suppliedCategories;
  }
  if (req.body?.notes !== undefined) {
    supplier.notes = cleanString(req.body.notes, 400) || undefined;
  }
  writeDb(db);
  res.json({ supplier });
});

app.delete('/api/admin/suppliers/:id', requireAdminAuth, requirePermission('suppliers'), (req, res) => {
  const db = readDb();
  const prevLen = db.suppliers.length;
  db.suppliers = db.suppliers.filter((s) => s.id !== req.params.id);
  if (db.suppliers.length === prevLen) {
    res.status(404).json({ error: 'Supplier not found.' });
    return;
  }
  writeDb(db);
  res.json({ ok: true });
});

// 6. Sales & POS (Atomically deducts stock & logs Stock Out movement)
app.post('/api/admin/sales', requireAdminAuth, requirePermission('pos'), (req: AuthenticatedRequest, res) => {
  const customerId = cleanString(req.body?.customerId, 80) || undefined;
  const customerName = cleanString(req.body?.customerName, 120) || 'Walk-in Customer';
  const customerPhone = cleanString(req.body?.customerPhone, 40) || undefined;
  const discount = cleanOptionalNumber(req.body?.discount) ?? 0;
  const paymentMethod = (cleanString(req.body?.paymentMethod, 30) ||
    'Cash') as PaymentMethod;
  const notes = cleanString(req.body?.notes, 400) || undefined;
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Add at least one item to complete the sale.' });
    return;
  }

  const db = readDb();
  const saleItems: OrderLineItem[] = [];
  let subtotal = 0;

  for (const raw of rawItems) {
    const productId = cleanString(raw?.productId, 80);
    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: `Product not found: ${productId}` });
      return;
    }
    const quantity = Math.max(1, cleanPositiveInt(raw?.quantity, 1));
    if (product.stockQty < quantity) {
      res.status(400).json({
        error: `Insufficient stock for ${product.name}. Available: ${product.stockQty}.`,
      });
      return;
    }
    const unitPrice = cleanOptionalNumber(raw?.unitPrice) ?? product.sellingPrice ?? 0;
    subtotal += unitPrice * quantity;
    saleItems.push({
      productId: product.id,
      productName: product.name,
      option: cleanString(raw?.option, 120) || product.options[0] || 'Standard',
      quantity,
      unitPrice,
    });
  }

  const now = new Date().toISOString();
  const receiptNumber = `POS-${db.counters.saleSeq++}`;
  const performedBy = req.adminSession?.fullName || 'Admin';

  // Deduct stock and log Stock Out movements
  for (const line of saleItems) {
    const product = db.products.find((p) => p.id === line.productId);
    if (product) {
      const previousQty = product.stockQty;
      const newQty = Math.max(0, previousQty - line.quantity);
      product.stockQty = newQty;
      product.availability = computeProductAvailability(product);
      product.updatedAt = now;

      db.stockMovements.push({
        id: generateId('stk'),
        productId: product.id,
        productName: product.name,
        type: 'OUT',
        quantity: line.quantity,
        previousQty,
        newQty,
        reason: 'POS Sale',
        reference: receiptNumber,
        performedBy,
        createdAt: now,
      });
    }
  }

  const totalAmount = Math.max(0, subtotal - discount);
  const sale: SaleRecord = {
    id: generateId('sale'),
    receiptNumber,
    customerId,
    customerName,
    customerPhone,
    items: saleItems,
    subtotal,
    discount,
    totalAmount,
    paymentMethod,
    notes,
    soldBy: performedBy,
    createdAt: now,
  };

  if (customerId) {
    const cust = db.customers.find((c) => c.id === customerId);
    if (cust) {
      cust.totalOrders += 1;
      cust.totalSpent += totalAmount;
      cust.updatedAt = now;
    }
  }

  db.sales.push(sale);
  writeDb(db);
  res.status(201).json({ sale });
});

// 7. Purchases CRUD (Receiving adds stock & logs Stock In movement)
app.post('/api/admin/purchases', requireAdminAuth, requirePermission('inventory'), (req: AuthenticatedRequest, res) => {
  const supplierId = cleanString(req.body?.supplierId, 80);
  const status = (cleanString(req.body?.status, 20) || 'Ordered') as PurchaseStatus;
  const notes = cleanString(req.body?.notes, 400) || undefined;
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  const db = readDb();
  const supplier = db.suppliers.find((s) => s.id === supplierId);
  if (!supplier) {
    res.status(400).json({ error: 'Select a valid supplier.' });
    return;
  }
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Add at least one item to the purchase order.' });
    return;
  }

  const items: PurchaseLineItem[] = [];
  let totalCost = 0;
  for (const raw of rawItems) {
    const product = db.products.find((p) => p.id === cleanString(raw?.productId, 80));
    if (!product) continue;
    const quantity = Math.max(1, cleanPositiveInt(raw?.quantity, 1));
    const unitCost = cleanOptionalNumber(raw?.unitCost) ?? product.costPrice ?? 0;
    totalCost += quantity * unitCost;
    items.push({
      productId: product.id,
      productName: product.name,
      quantity,
      unitCost,
    });
  }

  if (items.length === 0) {
    res.status(400).json({ error: 'No valid products selected.' });
    return;
  }

  const now = new Date().toISOString();
  const purchaseNumber = `PUR-${db.counters.purchaseSeq++}`;
  const purchase: PurchaseRecord = {
    id: generateId('pur'),
    purchaseNumber,
    supplierId: supplier.id,
    supplierName: supplier.companyName,
    items,
    totalCost,
    status,
    notes,
    createdAt: now,
    receivedAt: status === 'Received' ? now : undefined,
  };

  if (status === 'Received') {
    const performedBy = req.adminSession?.fullName || 'Admin';
    for (const line of items) {
      const product = db.products.find((p) => p.id === line.productId);
      if (product) {
        const previousQty = product.stockQty;
        const newQty = previousQty + line.quantity;
        product.stockQty = newQty;
        if (line.unitCost > 0) product.costPrice = line.unitCost;
        product.availability = computeProductAvailability(product);
        product.updatedAt = now;
        db.stockMovements.push({
          id: generateId('stk'),
          productId: product.id,
          productName: product.name,
          type: 'IN',
          quantity: line.quantity,
          previousQty,
          newQty,
          reason: `Supplier Purchase (${supplier.companyName})`,
          reference: purchaseNumber,
          performedBy,
          createdAt: now,
        });
      }
    }
  }

  db.purchases.push(purchase);
  writeDb(db);
  res.status(201).json({ purchase });
});

app.put('/api/admin/purchases/:id/receive', requireAdminAuth, requirePermission('inventory'), (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const purchase = db.purchases.find((p) => p.id === req.params.id);
  if (!purchase) {
    res.status(404).json({ error: 'Purchase order not found.' });
    return;
  }
  if (purchase.status === 'Received') {
    res.status(400).json({ error: 'Purchase order has already been received.' });
    return;
  }

  const now = new Date().toISOString();
  const performedBy = req.adminSession?.fullName || 'Admin';
  purchase.status = 'Received';
  purchase.receivedAt = now;

  for (const line of purchase.items) {
    const product = db.products.find((p) => p.id === line.productId);
    if (product) {
      const previousQty = product.stockQty;
      const newQty = previousQty + line.quantity;
      product.stockQty = newQty;
      if (line.unitCost > 0) product.costPrice = line.unitCost;
      product.availability = computeProductAvailability(product);
      product.updatedAt = now;
      db.stockMovements.push({
        id: generateId('stk'),
        productId: product.id,
        productName: product.name,
        type: 'IN',
        quantity: line.quantity,
        previousQty,
        newQty,
        reason: `Supplier Purchase (${purchase.supplierName})`,
        reference: purchase.purchaseNumber,
        performedBy,
        createdAt: now,
      });
    }
  }

  writeDb(db);
  res.json({ purchase });
});

// 8. Stock In & Stock Out Adjustments
app.post('/api/admin/stock-movements', requireAdminAuth, requirePermission('inventory'), (req: AuthenticatedRequest, res) => {
  const productId = cleanString(req.body?.productId, 80);
  const type = cleanString(req.body?.type, 20) as StockMovementType;
  const quantity = cleanPositiveInt(req.body?.quantity, 0);
  const reason = cleanString(req.body?.reason, 200);
  const reference = cleanString(req.body?.reference, 60) || undefined;

  if (!productId || !['IN', 'OUT', 'ADJUSTMENT'].includes(type) || quantity <= 0 || !reason) {
    res.status(400).json({
      error: 'Product, movement type, positive quantity, and reason are required.',
    });
    return;
  }

  const db = readDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const previousQty = product.stockQty;
  let newQty = previousQty;

  if (type === 'IN') {
    newQty = previousQty + quantity;
  } else if (type === 'OUT') {
    if (previousQty < quantity) {
      res.status(400).json({
        error: `Cannot remove ${quantity} units; only ${previousQty} in stock.`,
      });
      return;
    }
    newQty = previousQty - quantity;
  } else {
    newQty = quantity;
  }

  const now = new Date().toISOString();
  product.stockQty = newQty;
  product.availability = computeProductAvailability(product);
  product.updatedAt = now;

  const movement = {
    id: generateId('stk'),
    productId: product.id,
    productName: product.name,
    type,
    quantity,
    previousQty,
    newQty,
    reason,
    reference,
    performedBy: req.adminSession?.fullName || 'Admin',
    createdAt: now,
  };

  db.stockMovements.push(movement);
  writeDb(db);
  res.status(201).json({ movement, product });
});

// 9. Expenses CRUD
app.post('/api/admin/expenses', requireAdminAuth, requirePermission('expenses'), (req: AuthenticatedRequest, res) => {
  const title = cleanString(req.body?.title, 140);
  const category = (cleanString(req.body?.category, 60) || 'Other') as ExpenseCategory;
  const amount = cleanOptionalNumber(req.body?.amount);
  const paymentMethod = (cleanString(req.body?.paymentMethod, 30) ||
    'Cash') as PaymentMethod;
  const date = cleanString(req.body?.date, 20) || new Date().toISOString().slice(0, 10);
  const notes = cleanString(req.body?.notes, 400) || undefined;

  if (!title || amount === null || amount <= 0) {
    res.status(400).json({ error: 'Expense title and positive amount are required.' });
    return;
  }

  const db = readDb();
  const expense: ExpenseRecord = {
    id: generateId('exp'),
    title,
    category,
    amount,
    paymentMethod,
    date,
    notes,
    recordedBy: req.adminSession?.fullName || 'Admin',
    createdAt: new Date().toISOString(),
  };

  db.expenses.push(expense);
  writeDb(db);
  res.status(201).json({ expense });
});

app.delete('/api/admin/expenses/:id', requireAdminAuth, requirePermission('expenses'), (req, res) => {
  const db = readDb();
  const prevLen = db.expenses.length;
  db.expenses = db.expenses.filter((e) => e.id !== req.params.id);
  if (db.expenses.length === prevLen) {
    res.status(404).json({ error: 'Expense record not found.' });
    return;
  }
  writeDb(db);
  res.json({ ok: true });
});

// 10. Admin Settings (Sole Primary Super Admin only)
app.put('/api/admin/settings', requireAdminAuth, requireSuperAdmin, (req, res) => {
  const db = readDb();
  const s = db.settings;

  db.settings = {
    ...s,
    shortName: cleanString(req.body?.shortName, 40) || s.shortName,
    legalName: cleanString(req.body?.legalName, 120) || s.legalName,
    tagline: cleanString(req.body?.tagline, 180) || s.tagline,
    location: cleanString(req.body?.location, 200) || s.location,
    shortLocation: cleanString(req.body?.shortLocation, 100) || s.shortLocation,
    phoneDisplay: cleanString(req.body?.phoneDisplay, 40) || s.phoneDisplay,
    whatsappDigits:
      cleanString(req.body?.whatsappDigits, 20).replace(/\D/g, '') || s.whatsappDigits,
    officialEmail:
      req.body?.officialEmail !== undefined
        ? cleanString(req.body.officialEmail, 160)
        : s.officialEmail,
    weekdayHours: cleanString(req.body?.weekdayHours, 120) || s.weekdayHours,
    sundayHours: cleanString(req.body?.sundayHours, 120) || s.sundayHours,
    currencySymbol: cleanString(req.body?.currencySymbol, 6) || s.currencySymbol,
    defaultLowStockThreshold: Math.max(
      1,
      cleanPositiveInt(req.body?.defaultLowStockThreshold, s.defaultLowStockThreshold)
    ),
    receiptFooterNote:
      req.body?.receiptFooterNote !== undefined
        ? cleanString(req.body.receiptFooterNote, 240)
        : s.receiptFooterNote,
  };

  writeDb(db);
  res.json({ settings: db.settings });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Serving
// ---------------------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`A.A Dandi Nigerian Limited server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
