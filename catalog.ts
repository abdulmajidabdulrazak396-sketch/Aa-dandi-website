import type {
  CategoryRecord,
  ProductRecord,
  StoreSettings,
} from '../types/store';

export const BUSINESS_INFO: StoreSettings = {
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

export const DEFAULT_HERO_IMAGE =
  '/src/assets/images/hero_tech_showcase_1797149231662.jpg';

export type ProductItem = ProductRecord;

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  {
    id: 'cat-phones',
    name: 'Phones',
    description: 'Smartphones and mobile devices across trusted brands.',
    isActive: true,
    sortOrder: 1,
    createdAt: '',
  },
  {
    id: 'cat-power',
    name: 'Power & Charging',
    description: 'Power banks, fast wall chargers, and reinforced cables.',
    isActive: true,
    sortOrder: 2,
    createdAt: '',
  },
  {
    id: 'cat-audio',
    name: 'Audio & Wearables',
    description: 'Wireless earbuds, headphones, smartwatches, and Bluetooth speakers.',
    isActive: true,
    sortOrder: 3,
    createdAt: '',
  },
  {
    id: 'cat-storage',
    name: 'Storage & Protection',
    description: 'Memory cards, flash drives, phone cases, and screen protectors.',
    isActive: true,
    sortOrder: 4,
    createdAt: '',
  },
];

export const CATALOG_ITEMS: ProductRecord[] = [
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
  },
];

export interface EnquiryItem {
  key: string;
  productId: string;
  productName: string;
  selectedOption: string;
  quantity: number;
}

export function buildWhatsAppUrl(
  message: string,
  whatsappDigits = BUSINESS_INFO.whatsappDigits
): string {
  return `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function formatSingleProductWhatsAppMessage(
  topic: string,
  selectedOption?: string,
  note?: string,
  legalName = BUSINESS_INFO.legalName
): string {
  const optionLine = selectedOption ? ` (${selectedOption})` : '';
  const extraNote = note && note.trim() ? `\nNote: ${note.trim()}` : '';
  return `Hello ${legalName}, I am interested in ${topic}${optionLine}. Please send me the available options and prices.${extraNote}`;
}

export interface CustomerEnquiryInfo {
  fullName: string;
  phoneNumber: string;
  emailAddress?: string;
  deliveryLocation: string;
  additionalMessage?: string;
}

export function formatBagWhatsAppMessage(
  items: EnquiryItem[],
  customer?: CustomerEnquiryInfo,
  legalName = BUSINESS_INFO.legalName
): string {
  if (items.length === 0) {
    return `Hello ${legalName}, I would like to make an order enquiry.`;
  }

  const lines = items.map(
    (item, idx) =>
      `${idx + 1}. ${item.productName} (Option: ${item.selectedOption}) — Qty: ${item.quantity}`
  );

  const parts = [
    `Hello ${legalName},`,
    '',
    'I would like to request current availability and prices for the following items:',
    '',
    ...lines,
  ];

  const fullName = customer?.fullName.trim();
  const phoneNumber = customer?.phoneNumber.trim();
  const emailAddress = customer?.emailAddress?.trim();
  const deliveryLocation = customer?.deliveryLocation.trim();
  const additionalMessage = customer?.additionalMessage?.trim();

  if (
    fullName ||
    phoneNumber ||
    emailAddress ||
    deliveryLocation ||
    additionalMessage
  ) {
    parts.push('', 'Customer Information:');
    if (fullName) {
      parts.push(`- Full Name: ${fullName}`);
    }
    if (phoneNumber) {
      parts.push(`- Phone Number: ${phoneNumber}`);
    }
    if (emailAddress) {
      parts.push(`- Email Address: ${emailAddress}`);
    }
    if (deliveryLocation) {
      parts.push(`- Delivery Location: ${deliveryLocation}`);
    }
    if (additionalMessage) {
      parts.push(`- Additional Message: ${additionalMessage}`);
    }
  }

  parts.push(
    '',
    'Please let me know the current prices and availability. Thank you.'
  );
  return parts.join('\n');
}
