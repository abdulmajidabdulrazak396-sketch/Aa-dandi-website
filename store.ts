export type UserRole = 'Admin' | 'Manager' | 'Staff';
export type EmployeeRole = 'Manager' | 'Staff';
export type UserStatus = 'Active' | 'Disabled';

export type StaffPermission =
  | 'pos'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'expenses'
  | 'reports';

export const ALL_STAFF_PERMISSIONS: StaffPermission[] = [
  'pos',
  'orders',
  'products',
  'inventory',
  'customers',
  'suppliers',
  'expenses',
  'reports',
];

export const DEFAULT_ROLE_PERMISSIONS: Record<EmployeeRole, StaffPermission[]> = {
  Staff: ['pos', 'orders', 'inventory', 'customers'],
  Manager: ['pos', 'orders', 'products', 'inventory', 'customers', 'suppliers', 'expenses', 'reports'],
};

export interface AdminUserPublic {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isPrimarySuperAdmin?: boolean;
  permissions?: StaffPermission[];
  createdAt: string;
  lastLoginAt?: string;
}

export interface StoreSettings {
  shortName: string;
  legalName: string;
  tagline: string;
  location: string;
  shortLocation: string;
  phoneDisplay: string;
  whatsappDigits: string;
  officialEmail: string;
  weekdayHours: string;
  sundayHours: string;
  googleMapsUrl: string;
  currencySymbol: string;
  defaultLowStockThreshold: number;
  receiptFooterNote: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  categoryLabel: string;
  group: string;
  shortDescription: string;
  detailedDescription: string;
  costPrice: number;
  sellingPrice: number | null;
  showPriceOnWebsite: boolean;
  priceLabel: string;
  stockQty: number;
  lowStockThreshold: number;
  availability: string;
  imageSrc?: string;
  illustrationKind?: 'speaker' | 'storage' | 'protection';
  options: string[];
  whatsappQueryTopic: string;
  supplierId?: string;
  isActive: boolean;
  updatedAt: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

export type OrderSource = 'Website' | 'WhatsApp' | 'Walk-in';

export interface OrderLineItem {
  productId: string;
  productName: string;
  option: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  source: OrderSource;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryLocation: string;
  notes?: string;
  items: OrderLineItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerRecord {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierRecord {
  id: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email?: string;
  address: string;
  suppliedCategories: string;
  notes?: string;
  createdAt: string;
}

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'POS Card';

export interface SaleRecord {
  id: string;
  receiptNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  items: OrderLineItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  soldBy: string;
  createdAt: string;
}

export type PurchaseStatus = 'Ordered' | 'Received' | 'Cancelled';

export interface PurchaseLineItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseRecord {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseLineItem[];
  totalCost: number;
  status: PurchaseStatus;
  notes?: string;
  createdAt: string;
  receivedAt?: string;
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT';

export interface StockMovementRecord {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantity: number;
  previousQty: number;
  newQty: number;
  reason: string;
  reference?: string;
  performedBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Rent'
  | 'Utilities'
  | 'Transport & Logistics'
  | 'Staff & Allowance'
  | 'Repairs & Maintenance'
  | 'Marketing'
  | 'Other';

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  date: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export type ContactMessageStatus = 'New' | 'Replied' | 'Archived';

export interface ContactMessageRecord {
  id: string;
  fullName: string;
  emailAddress: string;
  phoneNumber: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: string;
}

export interface PublicStorePayload {
  settings: StoreSettings;
  categories: CategoryRecord[];
  products: ProductRecord[];
}

export interface AdminWorkspacePayload {
  settings: StoreSettings;
  categories: CategoryRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
  suppliers: SupplierRecord[];
  sales: SaleRecord[];
  purchases: PurchaseRecord[];
  stockMovements: StockMovementRecord[];
  expenses: ExpenseRecord[];
  contactMessages: ContactMessageRecord[];
  users: AdminUserPublic[];
}
