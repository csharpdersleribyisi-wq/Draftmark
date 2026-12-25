export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY';
export type InvoiceStatus = 'draft' | 'sent' | 'paid';
export type DiscountType = 'percent' | 'fixed';
export type InvoiceTemplate = 'classic' | 'modern' | 'editorial';
export type PaymentMethod =
  | ''
  | 'bank_transfer'
  | 'card'
  | 'check'
  | 'cash'
  | 'paypal'
  | 'other';

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  sortOrder: number;
}

export interface ClientRecord {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentDetails {
  paidDate: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
}

export interface InvoiceData {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  issueDate: string;
  dueDate: string;
  paidDate: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  template: InvoiceTemplate;
  accentColor: string;
  clientId: string;
  senderName: string;
  senderEmail: string;
  senderAddress: string;
  senderTaxId: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  discountType: DiscountType;
  discountValue: number;
  taxRate: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  items: LineItem[];
  notes: string;
  paymentTerms: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BusinessProfile {
  businessName: string;
  senderName: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  paymentInstructions: string;
  defaultCurrency: CurrencyCode;
  defaultTaxRate: number;
  defaultTemplate: InvoiceTemplate;
  defaultAccentColor: string;
}

/**
 * Validation constraints synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  INVOICE_NUMBER_PATTERN: /^[A-Za-z0-9\-_/]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  HEX_COLOR_PATTERN: /^#[0-9A-Fa-f]{6}$/,
  CURRENCIES: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'] as const,
  STATUSES: ['draft', 'sent', 'paid'] as const,
  DISCOUNT_TYPES: ['percent', 'fixed'] as const,
  TEMPLATES: ['classic', 'modern', 'editorial'] as const,
  PAYMENT_METHODS: [
    '',
    'bank_transfer',
    'card',
    'check',
    'cash',
    'paypal',
    'other',
  ] as const,
  MAX_LINE_ITEMS: 100,
  MAX_LENGTHS: {
    invoiceNumber: 40,
    senderName: 120,
    senderEmail: 160,
    senderAddress: 300,
    senderTaxId: 60,
    clientName: 120,
    clientCompany: 120,
    clientEmail: 160,
    clientAddress: 300,
    notes: 800,
    paymentTerms: 500,
    paymentReference: 80,
    itemDescription: 240,
    businessName: 120,
    phone: 40,
    paymentInstructions: 500,
    clientNotes: 500,
  },
} as const;

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; decimals: number }> = {
  USD: { symbol: '$', label: 'USD ($)', decimals: 2 },
  EUR: { symbol: '€', label: 'EUR (€)', decimals: 2 },
  GBP: { symbol: '£', label: 'GBP (£)', decimals: 2 },
  CAD: { symbol: 'CA$', label: 'CAD (CA$)', decimals: 2 },
  AUD: { symbol: 'A$', label: 'AUD (A$)', decimals: 2 },
  JPY: { symbol: '¥', label: 'JPY (¥)', decimals: 0 },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  '': 'Unspecified',
  bank_transfer: 'Bank transfer / ACH',
  card: 'Credit / debit card',
  check: 'Check',
  cash: 'Cash',
  paypal: 'PayPal / Stripe link',
  other: 'Other',
};

export const INVOICE_TEMPLATE_META: Array<{
  id: InvoiceTemplate;
  label: string;
  description: string;
}> = [
  { id: 'classic', label: 'Classic', description: 'Two-column header with crisp table grid' },
  { id: 'modern', label: 'Modern', description: 'Accent top bar with tinted total summary' },
  { id: 'editorial', label: 'Minimal', description: 'Airy layout with fine horizontal rules' },
];

export const ACCENT_COLOR_PRESETS: Array<{ hex: string; label: string }> = [
  { hex: '#1D4ED8', label: 'Royal Blue' },
  { hex: '#0F172A', label: 'Slate Ink' },
  { hex: '#15803D', label: 'Forest Green' },
  { hex: '#9F1239', label: 'Burgundy' },
  { hex: '#B45309', label: 'Bronze' },
  { hex: '#334155', label: 'Graphite' },
];

export function sanitizeAccentColor(value: string | undefined, fallback = '#1D4ED8'): string {
  if (typeof value === 'string' && SCHEMA_LIMITS.HEX_COLOR_PATTERN.test(value)) {
    return value.toUpperCase();
  }
  return fallback;
}

export function sanitizeTemplate(value: string | undefined, fallback: InvoiceTemplate = 'classic'): InvoiceTemplate {
  if (value && (SCHEMA_LIMITS.TEMPLATES as readonly string[]).includes(value)) {
    return value as InvoiceTemplate;
  }
  return fallback;
}

export function sanitizePaymentMethod(value: string | undefined): PaymentMethod {
  if (value && (SCHEMA_LIMITS.PAYMENT_METHODS as readonly string[]).includes(value)) {
    return value as PaymentMethod;
  }
  return '';
}

export function hexToRgb(hex: string): [number, number, number] {
  const safe = sanitizeAccentColor(hex);
  const num = parseInt(safe.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function clampString(value: string, maxLength: number): string {
  return (value ?? '').slice(0, maxLength);
}

export function sanitizeInvoiceNumber(value: string): string {
  const cleaned = (value ?? '').replace(/[^A-Za-z0-9\-_/]/g, '');
  return (cleaned || 'INV-001').slice(0, SCHEMA_LIMITS.MAX_LENGTHS.invoiceNumber);
}

export function roundCurrency(value: number, currency: CurrencyCode = 'USD'): number {
  const decimals = CURRENCY_META[currency]?.decimals ?? 2;
  const factor = Math.pow(10, decimals);
  return Math.round((Number.isFinite(value) ? value : 0) * factor) / factor;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function computeInvoiceTotals(
  items: LineItem[],
  discountType: DiscountType,
  discountValue: number,
  taxRate: number,
  currency: CurrencyCode
) {
  const normalizedItems = items.map((item, idx) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const rate = Math.max(0, Number.isFinite(item.rate) ? item.rate : 0);
    const amount = roundCurrency(qty * rate, currency);
    return {
      ...item,
      quantity: qty,
      rate,
      amount,
      sortOrder: idx,
    };
  });

  const subtotal = roundCurrency(
    normalizedItems.reduce((sum, item) => sum + item.amount, 0),
    currency
  );

  const safeDiscountVal = Math.max(0, Number.isFinite(discountValue) ? discountValue : 0);
  let discountAmount = 0;
  if (discountType === 'percent') {
    const pct = Math.min(100, safeDiscountVal);
    discountAmount = roundCurrency((subtotal * pct) / 100, currency);
  } else {
    discountAmount = roundCurrency(Math.min(subtotal, safeDiscountVal), currency);
  }

  const taxableBase = Math.max(0, roundCurrency(subtotal - discountAmount, currency));
  const safeTaxRate = Math.min(100, Math.max(0, Number.isFinite(taxRate) ? taxRate : 0));
  const taxAmount = roundCurrency((taxableBase * safeTaxRate) / 100, currency);
  const total = roundCurrency(taxableBase + taxAmount, currency);

  return {
    items: normalizedItems,
    subtotal,
    discountAmount,
    taxAmount,
    total,
  };
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
  const parsed = SCHEMA_LIMITS.DATE_PATTERN.test(isoDate)
    ? new Date(`${isoDate}T00:00:00Z`)
    : new Date();
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function formatDisplayDate(isoDate: string): string {
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function isInvoiceOverdue(invoice: Pick<InvoiceData, 'status' | 'dueDate'>): boolean {
  if (invoice.status !== 'sent') return false;
  return invoice.dueDate < getTodayIso();
}

export function createDefaultBusinessProfile(): BusinessProfile {
  return {
    businessName: 'Northstar Independent Studio',
    senderName: 'Alex Mercer',
    email: 'alex@northstarstudio.co',
    phone: '+1 (415) 555-0192',
    address: '548 Market St, Suite 412\nSan Francisco, CA 94104',
    taxId: 'EIN 84-2910482',
    paymentInstructions: 'ACH Routing: 121000358 · Account: 4092817490\nOr pay via wire transfer within payment terms.',
    defaultCurrency: 'USD',
    defaultTaxRate: 0,
    defaultTemplate: 'classic',
    defaultAccentColor: '#1D4ED8',
  };
}

export function createEmptyClient(): ClientRecord {
  return {
    id: generateId('cli'),
    name: '',
    company: '',
    email: '',
    phone: '',
    address: '',
    taxId: '',
    notes: '',
  };
}

export function createEmptyInvoice(
  profile: BusinessProfile,
  nextSequenceNumber = 1,
  client?: ClientRecord
): InvoiceData {
  const today = getTodayIso();
  const due = addDaysIso(today, 30);
  const padded = String(nextSequenceNumber).padStart(3, '0');
  const year = today.slice(0, 4);
  const item: LineItem = {
    id: generateId('item'),
    description: '',
    quantity: 1,
    rate: 0,
    amount: 0,
    sortOrder: 0,
  };

  return {
    id: generateId('inv'),
    invoiceNumber: `INV-${year}-${padded}`,
    status: 'draft',
    currency: profile.defaultCurrency,
    issueDate: today,
    dueDate: due,
    paidDate: '',
    paymentMethod: '',
    paymentReference: '',
    template: profile.defaultTemplate || 'classic',
    accentColor: profile.defaultAccentColor || '#1D4ED8',
    clientId: client?.id || '',
    senderName: profile.businessName || profile.senderName,
    senderEmail: profile.email,
    senderAddress: profile.address,
    senderTaxId: profile.taxId,
    clientName: client?.name || '',
    clientCompany: client?.company || '',
    clientEmail: client?.email || '',
    clientAddress: client?.address || '',
    discountType: 'percent',
    discountValue: 0,
    taxRate: profile.defaultTaxRate,
    subtotal: 0,
    discountAmount: 0,
    taxAmount: 0,
    total: 0,
    itemCount: 1,
    items: [item],
    notes: 'Thank you for your business. Please reach out with any questions.',
    paymentTerms: profile.paymentInstructions || 'Net 30 days from invoice date.',
  };
}
