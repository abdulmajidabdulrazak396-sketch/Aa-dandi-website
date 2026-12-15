import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AdminUserPublic,
  AdminWorkspacePayload,
  CategoryRecord,
  ContactMessageRecord,
  CustomerRecord,
  ExpenseRecord,
  OrderRecord,
  ProductRecord,
  PublicStorePayload,
  PurchaseRecord,
  SaleRecord,
  StockMovementRecord,
  StoreSettings,
  SupplierRecord,
  UserRole,
  UserStatus,
} from '../src/types/store.ts';

export interface StoredUserRecord {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface DatabaseSchema {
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
  users: StoredUserRecord[];
  counters: {
    orderSeq: number;
    saleSeq: number;
    purchaseSeq: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'aadandi_db.json');
const TMP_FILE = path.resolve(DATA_DIR, 'aadandi_db.json.tmp');

if (
  !DB_FILE.startsWith(DATA_DIR + path.sep) ||
  !TMP_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Database file path escaped confined data directory');
}

function createInitialDatabase(): DatabaseSchema {
  const now = new Date().toISOString();

  const settings: StoreSettings = {
    shortName: 'A.A Dandi',
    legalName: 'A.A Dandi Nigerian Limited',
    tagline: 'Technology for a Better Tomorrow.',
    location: 'Kanti, Kazaure, Jigawa State, Nigeria',
    shortLocation: 'Kanti, Kazaure · Jigawa State',
    phoneDisplay: '+234 906 951 7366',
    whatsappDigits: '2349069517366',
    officialEmail: '',
    weekdayHours: 'Monday – Saturday: 8:00 AM – 11:00 PM',
    sundayHours: 'Sunday: WhatsApp Enquiries Only',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Kanti%2C+Kazaure%2C+Jigawa+State%2C+Nigeria',
    currencySymbol: '₦',
    defaultLowStockThreshold: 5,
    receiptFooterNote: 'Thank you for shopping with A.A Dandi Nigerian Limited, Kazaure.',
  };

  const categories: CategoryRecord[] = [
    {
      id: 'cat-phones',
      name: 'Phones',
      description: 'Smartphones and mobile devices across trusted brands.',
      isActive: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: 'cat-power',
      name: 'Power & Charging',
      description: 'Power banks, fast wall chargers, and reinforced cables.',
      isActive: true,
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: 'cat-audio',
      name: 'Audio & Wearables',
      description: 'Wireless earbuds, headphones, smartwatches, and Bluetooth speakers.',
      isActive: true,
      sortOrder: 3,
      createdAt: now,
    },
    {
      id: 'cat-storage',
      name: 'Storage & Protection',
      description: 'Memory cards, flash drives, phone cases, and screen protectors.',
      isActive: true,
      sortOrder: 4,
      createdAt: now,
    },
  ];

  const products: ProductRecord[] = [
    {
      id: 'mobile-phones',
      sku: 'AAD-PHN-001',
      name: 'Mobile Phones',
      categoryLabel: 'Smartphones',
      group: 'Phones',
      shortDescription: 'Different brands and models.',
      detailedDescription:
        'Genuine brand-new and clean-grade smartphones from trusted global brands. Reach out for current storage capacities, colors, and daily Kazaure store pricing.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 18,
      lowStockThreshold: 5,
      availability: 'In Stock',
      imageSrc: '/src/assets/images/product_mobile_phones_1797149234105.jpg',
      options: ['Samsung Galaxy', 'Apple iPhone', 'Tecno / Infinix', 'Xiaomi / Redmi'],
      whatsappQueryTopic: 'Mobile Phones',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'power-banks',
      sku: 'AAD-PWR-002',
      name: 'Power Banks',
      categoryLabel: 'Portable Power',
      group: 'Power & Charging',
      shortDescription: 'Portable charging solutions.',
      detailedDescription:
        'High-capacity fast-charging power banks built for dependable backup power on the road, at work, or during outages. Multiple USB-A and USB-C PD outputs available.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 24,
      lowStockThreshold: 5,
      availability: 'In Stock',
      imageSrc: '/src/assets/images/product_power_banks_1797149232414.jpg',
      options: ['10,000 mAh Compact', '20,000 mAh Fast Charge', '30,000 mAh Heavy Duty'],
      whatsappQueryTopic: 'Power Banks',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'chargers-cables',
      sku: 'AAD-CHG-003',
      name: 'Chargers & Cables',
      categoryLabel: 'Charging Gear',
      group: 'Power & Charging',
      shortDescription: 'Charging accessories for your devices.',
      detailedDescription:
        'Original wall adapters, GaN fast chargers, car chargers, and reinforced braided USB-C, Lightning, and Micro-USB cables tested for steady power delivery.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 35,
      lowStockThreshold: 8,
      availability: 'In Stock',
      imageSrc: '/src/assets/images/product_charging_accessories_1797149234827.jpg',
      options: [
        'USB-C Fast Adapter',
        'USB-C to USB-C Cable',
        'iPhone Lightning Cable',
        'Micro-USB Cable',
      ],
      whatsappQueryTopic: 'Chargers and Cables',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'earpieces-headphones',
      sku: 'AAD-AUD-004',
      name: 'Earpieces & Headphones',
      categoryLabel: 'Personal Audio',
      group: 'Audio & Wearables',
      shortDescription: 'Audio accessories for everyday use.',
      detailedDescription:
        'Crisp wireless earbuds with charging cases, comfortable over-ear Bluetooth headphones, and reliable wired earpieces for clear calls and everyday listening.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 15,
      lowStockThreshold: 5,
      availability: 'In Stock',
      imageSrc: '/src/assets/images/product_audio_gear_1797149234783.jpg',
      options: ['True Wireless Earbuds', 'Over-Ear Bluetooth', 'Wired Type-C / 3.5mm'],
      whatsappQueryTopic: 'Earpieces and Headphones',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'smart-watches',
      sku: 'AAD-WTC-005',
      name: 'Smart Watches',
      categoryLabel: 'Wearables',
      group: 'Audio & Wearables',
      shortDescription: 'Smart wearable accessories.',
      detailedDescription:
        'Modern smartwatches for call notifications, fitness tracking, and daily timekeeping, compatible with both Android and iOS devices, plus replacement straps.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 4,
      lowStockThreshold: 5,
      availability: 'Low Stock',
      imageSrc: '/src/assets/images/product_smart_watches_1797149233996.jpg',
      options: ['AMOLED Calling Watch', 'Sport Fitness Band', 'Replacement Straps'],
      whatsappQueryTopic: 'Smart Watches',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'bluetooth-speakers',
      sku: 'AAD-SPK-006',
      name: 'Bluetooth Speakers',
      categoryLabel: 'Wireless Audio',
      group: 'Audio & Wearables',
      shortDescription: 'Portable speakers and audio devices.',
      detailedDescription:
        'Compact portable Bluetooth speakers with rich bass, long battery playback, FM/AUX support, and durable finishes suited for indoor and outdoor gatherings.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 12,
      lowStockThreshold: 5,
      availability: 'In Stock',
      illustrationKind: 'speaker',
      options: ['Pocket Mini Speaker', 'Outdoor Bass Speaker', 'Home Soundbar / Desktop'],
      whatsappQueryTopic: 'Bluetooth Speakers',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'memory-flash-drives',
      sku: 'AAD-STR-007',
      name: 'Memory Cards & Flash Drives',
      categoryLabel: 'Digital Storage',
      group: 'Storage & Protection',
      shortDescription: 'Storage accessories.',
      detailedDescription:
        'High-speed microSD memory cards for phones and cameras alongside dual USB-C / USB-A OTG flash drives for quick file backups and transfers.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 30,
      lowStockThreshold: 6,
      availability: 'In Stock',
      illustrationKind: 'storage',
      options: [
        '32GB MicroSD / Flash',
        '64GB MicroSD / Flash',
        '128GB High-Speed',
        '256GB Pro Storage',
      ],
      whatsappQueryTopic: 'Memory Cards and Flash Drives',
      isActive: true,
      updatedAt: now,
    },
    {
      id: 'cases-screen-protectors',
      sku: 'AAD-PRT-008',
      name: 'Phone Cases & Screen Protectors',
      categoryLabel: 'Device Protection',
      group: 'Storage & Protection',
      shortDescription: 'Protection for your mobile phone.',
      detailedDescription:
        'Shock-absorbing matte silicone and rugged bumper cases paired with 9H tempered glass and privacy screen guards fitted for popular phone models.',
      costPrice: 0,
      sellingPrice: null,
      showPriceOnWebsite: false,
      priceLabel: 'Contact for Price',
      stockQty: 40,
      lowStockThreshold: 10,
      availability: 'In Stock',
      illustrationKind: 'protection',
      options: [
        'Shockproof Matte Case',
        'Clear Silicone Case',
        '9H Tempered Glass',
        'Privacy Screen Guard',
      ],
      whatsappQueryTopic: 'Phone Cases and Screen Protectors',
      isActive: true,
      updatedAt: now,
    },
  ];

  return {
    settings,
    categories,
    products,
    orders: [],
    customers: [],
    suppliers: [],
    sales: [],
    purchases: [],
    stockMovements: [],
    expenses: [],
    contactMessages: [],
    users: [],
    counters: {
      orderSeq: 1001,
      saleSeq: 1001,
      purchaseSeq: 1001,
    },
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDb(): DatabaseSchema {
  if (cachedDb) {
    return cachedDb;
  }
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    writeDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    cachedDb = parsed;
    return parsed;
  } catch {
    const fallback = createInitialDatabase();
    writeDb(fallback);
    return fallback;
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureDataDir();
  cachedDb = data;
  fs.writeFileSync(TMP_FILE, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(TMP_FILE, DB_FILE);
}

export function computeProductAvailability(product: ProductRecord): string {
  if (product.stockQty <= 0) return 'Out of Stock';
  if (product.stockQty <= product.lowStockThreshold) return 'Low Stock';
  return 'In Stock';
}

export function computePriceLabel(
  product: ProductRecord,
  currencySymbol: string
): string {
  if (
    product.showPriceOnWebsite &&
    typeof product.sellingPrice === 'number' &&
    product.sellingPrice > 0
  ) {
    return `${currencySymbol}${product.sellingPrice.toLocaleString('en-NG')}`;
  }
  return 'Contact for Price';
}

export function sanitizePublicUser(user: StoredUserRecord): AdminUserPublic {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export function getPublicStorePayload(): PublicStorePayload {
  const db = readDb();
  const activeCategories = [...db.categories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const activeProducts = db.products
    .filter((p) => p.isActive)
    .map((p) => ({
      ...p,
      availability: computeProductAvailability(p),
      priceLabel: computePriceLabel(p, db.settings.currencySymbol),
    }));

  return {
    settings: db.settings,
    categories: activeCategories,
    products: activeProducts,
  };
}

export function getAdminWorkspacePayload(): AdminWorkspacePayload {
  const db = readDb();
  return {
    settings: db.settings,
    categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    products: db.products.map((p) => ({
      ...p,
      availability: computeProductAvailability(p),
      priceLabel: computePriceLabel(p, db.settings.currencySymbol),
    })),
    orders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    customers: [...db.customers].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    suppliers: [...db.suppliers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    sales: [...db.sales].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    purchases: [...db.purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    stockMovements: [...db.stockMovements].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    expenses: [...db.expenses].sort((a, b) => b.date.localeCompare(a.date)),
    contactMessages: [...db.contactMessages].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    users: db.users.map(sanitizePublicUser),
  };
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
