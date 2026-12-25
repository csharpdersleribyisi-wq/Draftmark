import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  addDaysIso,
  BusinessProfile,
  clampString,
  ClientRecord,
  computeInvoiceTotals,
  createDefaultBusinessProfile,
  CurrencyCode,
  generateId,
  getTodayIso,
  InvoiceData,
  InvoiceStatus,
  LineItem,
  PaymentDetails,
  sanitizeAccentColor,
  sanitizeInvoiceNumber,
  sanitizePaymentMethod,
  sanitizeTemplate,
  SCHEMA_LIMITS,
} from '../types/invoice';

const LOCAL_INVOICES_KEY = 'draftmark_local_invoices_v1';
const LOCAL_PROFILE_KEY = 'draftmark_local_profile_v1';
const LOCAL_CLIENTS_KEY = 'draftmark_local_clients_v1';
const LOCAL_SEEDED_KEY = 'draftmark_local_seeded_v1';

function timestampToIso(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

function sanitizeDate(value: string, fallback: string): string {
  return SCHEMA_LIMITS.DATE_PATTERN.test(value) ? value : fallback;
}

function sanitizeOptionalDate(value: string | undefined): string {
  if (!value) return '';
  return SCHEMA_LIMITS.DATE_PATTERN.test(value) ? value : '';
}

function sanitizeCurrency(c: CurrencyCode): CurrencyCode {
  return (SCHEMA_LIMITS.CURRENCIES as readonly string[]).includes(c) ? c : 'USD';
}

export function sanitizeInvoiceForStorage(invoice: InvoiceData) {
  const currency = sanitizeCurrency(invoice.currency);
  const clampedItems = invoice.items.slice(0, SCHEMA_LIMITS.MAX_LINE_ITEMS).map((item, idx) => ({
    id: SCHEMA_LIMITS.ID_PATTERN.test(item.id) ? item.id.slice(0, 128) : generateId('item'),
    description: clampString(item.description, SCHEMA_LIMITS.MAX_LENGTHS.itemDescription),
    quantity: Math.min(1000000, Math.max(0, Number(item.quantity) || 0)),
    rate: Math.min(100000000, Math.max(0, Number(item.rate) || 0)),
    amount: 0,
    sortOrder: idx,
  }));

  const totals = computeInvoiceTotals(
    clampedItems,
    invoice.discountType === 'fixed' ? 'fixed' : 'percent',
    Number(invoice.discountValue) || 0,
    Number(invoice.taxRate) || 0,
    currency
  );

  const today = getTodayIso();
  const safeDiscountValue =
    invoice.discountType === 'percent'
      ? Math.min(100, Math.max(0, Number(invoice.discountValue) || 0))
      : Math.max(0, Number(invoice.discountValue) || 0);

  const safeClientId =
    invoice.clientId && SCHEMA_LIMITS.ID_PATTERN.test(invoice.clientId)
      ? invoice.clientId.slice(0, 128)
      : '';

  return {
    normalizedItems: totals.items,
    headerPayload: {
      invoiceNumber: sanitizeInvoiceNumber(invoice.invoiceNumber),
      currency,
      issueDate: sanitizeDate(invoice.issueDate, today),
      dueDate: sanitizeDate(invoice.dueDate, addDaysIso(today, 30)),
      template: sanitizeTemplate(invoice.template),
      accentColor: sanitizeAccentColor(invoice.accentColor),
      clientId: safeClientId,
      senderName: clampString(invoice.senderName, SCHEMA_LIMITS.MAX_LENGTHS.senderName),
      senderEmail: clampString(invoice.senderEmail, SCHEMA_LIMITS.MAX_LENGTHS.senderEmail),
      senderAddress: clampString(invoice.senderAddress, SCHEMA_LIMITS.MAX_LENGTHS.senderAddress),
      senderTaxId: clampString(invoice.senderTaxId, SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId),
      clientName: clampString(invoice.clientName, SCHEMA_LIMITS.MAX_LENGTHS.clientName),
      clientCompany: clampString(invoice.clientCompany, SCHEMA_LIMITS.MAX_LENGTHS.clientCompany),
      clientEmail: clampString(invoice.clientEmail, SCHEMA_LIMITS.MAX_LENGTHS.clientEmail),
      clientAddress: clampString(invoice.clientAddress, SCHEMA_LIMITS.MAX_LENGTHS.clientAddress),
      discountType: invoice.discountType === 'fixed' ? ('fixed' as const) : ('percent' as const),
      discountValue: safeDiscountValue,
      taxRate: Math.min(100, Math.max(0, Number(invoice.taxRate) || 0)),
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: totals.items.length,
      notes: clampString(invoice.notes, SCHEMA_LIMITS.MAX_LENGTHS.notes),
      paymentTerms: clampString(invoice.paymentTerms, SCHEMA_LIMITS.MAX_LENGTHS.paymentTerms),
    },
  };
}

export async function fetchInvoices(uid: string): Promise<InvoiceData[]> {
  const path = `users/${uid}/invoices`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snapshot = await getDocs(q);
    const list: InvoiceData[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        invoiceNumber: String(data.invoiceNumber ?? ''),
        status: (data.status as InvoiceStatus) ?? 'draft',
        currency: (data.currency as CurrencyCode) ?? 'USD',
        issueDate: String(data.issueDate ?? getTodayIso()),
        dueDate: String(data.dueDate ?? getTodayIso()),
        paidDate: sanitizeOptionalDate(data.paidDate ? String(data.paidDate) : ''),
        paymentMethod: sanitizePaymentMethod(data.paymentMethod ? String(data.paymentMethod) : ''),
        paymentReference: String(data.paymentReference ?? ''),
        template: sanitizeTemplate(data.template ? String(data.template) : undefined),
        accentColor: sanitizeAccentColor(data.accentColor ? String(data.accentColor) : undefined),
        clientId: String(data.clientId ?? ''),
        senderName: String(data.senderName ?? ''),
        senderEmail: String(data.senderEmail ?? ''),
        senderAddress: String(data.senderAddress ?? ''),
        senderTaxId: String(data.senderTaxId ?? ''),
        clientName: String(data.clientName ?? ''),
        clientCompany: String(data.clientCompany ?? ''),
        clientEmail: String(data.clientEmail ?? ''),
        clientAddress: String(data.clientAddress ?? ''),
        discountType: data.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: Number(data.discountValue ?? 0),
        taxRate: Number(data.taxRate ?? 0),
        subtotal: Number(data.subtotal ?? 0),
        discountAmount: Number(data.discountAmount ?? 0),
        taxAmount: Number(data.taxAmount ?? 0),
        total: Number(data.total ?? 0),
        itemCount: Number(data.itemCount ?? 0),
        items: [],
        notes: String(data.notes ?? ''),
        paymentTerms: String(data.paymentTerms ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });

    list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInvoiceItems(uid: string, invoiceId: string): Promise<LineItem[]> {
  const path = `users/${uid}/invoices/${invoiceId}/items`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('invoiceId', '==', invoiceId),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const items: LineItem[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        description: String(data.description ?? ''),
        quantity: Number(data.quantity ?? 0),
        rate: Number(data.rate ?? 0),
        amount: Number(data.amount ?? 0),
        sortOrder: Number(data.sortOrder ?? 0),
      };
    });
    items.sort((a, b) => a.sortOrder - b.sortOrder);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function transitionInvoiceStatus(
  uid: string,
  invoiceId: string,
  fromStatus: InvoiceStatus,
  toStatus: InvoiceStatus,
  payment?: PaymentDetails
): Promise<void> {
  if (fromStatus === toStatus) return;
  if (fromStatus === 'paid') return;

  const docPath = `users/${uid}/invoices/${invoiceId}`;
  try {
    const ref = doc(db, 'users', uid, 'invoices', invoiceId);
    if (toStatus === 'paid') {
      const paymentPayload = {
        status: 'paid',
        paidDate: sanitizeOptionalDate(payment?.paidDate) || getTodayIso(),
        paymentMethod: sanitizePaymentMethod(payment?.paymentMethod),
        paymentReference: clampString(
          payment?.paymentReference || '',
          SCHEMA_LIMITS.MAX_LENGTHS.paymentReference
        ),
        updatedAt: serverTimestamp(),
      };
      if (fromStatus === 'draft') {
        await updateDoc(ref, { status: 'sent', updatedAt: serverTimestamp() });
      }
      await updateDoc(ref, paymentPayload);
    } else {
      await updateDoc(ref, { status: toStatus, updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function saveInvoiceWithItems(
  uid: string,
  invoice: InvoiceData,
  isNew: boolean,
  existingItemIds: string[],
  previousSavedStatus?: InvoiceStatus
): Promise<InvoiceData> {
  const safeId = SCHEMA_LIMITS.ID_PATTERN.test(invoice.id) ? invoice.id : generateId('inv');
  const invoicePath = `users/${uid}/invoices/${safeId}`;
  const { normalizedItems, headerPayload } = sanitizeInvoiceForStorage({ ...invoice, id: safeId });

  try {
    const batch = writeBatch(db);
    const invoiceRef = doc(db, 'users', uid, 'invoices', safeId);

    if (isNew) {
      batch.set(invoiceRef, {
        ownerId: uid,
        status: 'draft',
        paidDate: '',
        paymentMethod: '',
        paymentReference: '',
        ...headerPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(invoiceRef, {
        ...headerPayload,
        updatedAt: serverTimestamp(),
      });
    }

    const nextItemIds = new Set(normalizedItems.map((i) => i.id));
    for (const oldId of existingItemIds) {
      if (!nextItemIds.has(oldId)) {
        batch.delete(doc(db, 'users', uid, 'invoices', safeId, 'items', oldId));
      }
    }

    for (const item of normalizedItems) {
      const itemRef = doc(db, 'users', uid, 'invoices', safeId, 'items', item.id);
      if (!isNew && existingItemIds.includes(item.id)) {
        batch.update(itemRef, {
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          amount: item.amount,
          sortOrder: item.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(itemRef, {
          ownerId: uid,
          invoiceId: safeId,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          amount: item.amount,
          sortOrder: item.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    const currentStatusInDb: InvoiceStatus = isNew ? 'draft' : previousSavedStatus ?? invoice.status;
    if (currentStatusInDb !== invoice.status) {
      await transitionInvoiceStatus(uid, safeId, currentStatusInDb, invoice.status, {
        paidDate: invoice.paidDate || getTodayIso(),
        paymentMethod: invoice.paymentMethod || '',
        paymentReference: invoice.paymentReference || '',
      });
    }

    const nowIso = new Date().toISOString();
    return {
      ...invoice,
      id: safeId,
      ...headerPayload,
      paidDate: invoice.status === 'paid' ? invoice.paidDate || getTodayIso() : invoice.paidDate || '',
      paymentMethod: invoice.paymentMethod || '',
      paymentReference: invoice.paymentReference || '',
      items: normalizedItems,
      createdAt: invoice.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, invoicePath);
  }
}

export async function deleteInvoiceFromCloud(uid: string, invoiceId: string): Promise<void> {
  const invoicePath = `users/${uid}/invoices/${invoiceId}`;
  try {
    const items = await fetchInvoiceItems(uid, invoiceId);
    const batch = writeBatch(db);
    for (const item of items) {
      batch.delete(doc(db, 'users', uid, 'invoices', invoiceId, 'items', item.id));
    }
    batch.delete(doc(db, 'users', uid, 'invoices', invoiceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, invoicePath);
  }
}

// Clients CRUD
export async function fetchClients(uid: string): Promise<ClientRecord[]> {
  const path = `users/${uid}/clients`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snapshot = await getDocs(q);
    const list: ClientRecord[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        company: String(data.company ?? ''),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        address: String(data.address ?? ''),
        taxId: String(data.taxId ?? ''),
        notes: String(data.notes ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
    list.sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveClientToCloud(
  uid: string,
  client: ClientRecord,
  isNew: boolean
): Promise<ClientRecord> {
  const safeId = SCHEMA_LIMITS.ID_PATTERN.test(client.id) ? client.id : generateId('cli');
  const path = `users/${uid}/clients/${safeId}`;
  const clean = {
    name: clampString(client.name, SCHEMA_LIMITS.MAX_LENGTHS.clientName),
    company: clampString(client.company, SCHEMA_LIMITS.MAX_LENGTHS.clientCompany),
    email: clampString(client.email, SCHEMA_LIMITS.MAX_LENGTHS.clientEmail),
    phone: clampString(client.phone, SCHEMA_LIMITS.MAX_LENGTHS.phone),
    address: clampString(client.address, SCHEMA_LIMITS.MAX_LENGTHS.clientAddress),
    taxId: clampString(client.taxId, SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId),
    notes: clampString(client.notes, SCHEMA_LIMITS.MAX_LENGTHS.clientNotes),
  };

  try {
    const ref = doc(db, 'users', uid, 'clients', safeId);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    const nowIso = new Date().toISOString();
    return {
      id: safeId,
      ...clean,
      createdAt: client.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteClientFromCloud(uid: string, clientId: string): Promise<void> {
  const path = `users/${uid}/clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchBusinessProfile(uid: string): Promise<BusinessProfile | null> {
  const path = `users/${uid}/profile/business`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'business'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      businessName: String(data.businessName ?? ''),
      senderName: String(data.senderName ?? ''),
      email: String(data.email ?? ''),
      phone: String(data.phone ?? ''),
      address: String(data.address ?? ''),
      taxId: String(data.taxId ?? ''),
      paymentInstructions: String(data.paymentInstructions ?? ''),
      defaultCurrency: sanitizeCurrency((data.defaultCurrency as CurrencyCode) ?? 'USD'),
      defaultTaxRate: Number(data.defaultTaxRate ?? 0),
      defaultTemplate: sanitizeTemplate(data.defaultTemplate ? String(data.defaultTemplate) : undefined),
      defaultAccentColor: sanitizeAccentColor(
        data.defaultAccentColor ? String(data.defaultAccentColor) : undefined
      ),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBusinessProfile(uid: string, profile: BusinessProfile): Promise<BusinessProfile> {
  const path = `users/${uid}/profile/business`;
  const clean: BusinessProfile = {
    businessName: clampString(profile.businessName, SCHEMA_LIMITS.MAX_LENGTHS.businessName),
    senderName: clampString(profile.senderName, SCHEMA_LIMITS.MAX_LENGTHS.senderName),
    email: clampString(profile.email, SCHEMA_LIMITS.MAX_LENGTHS.senderEmail),
    phone: clampString(profile.phone, SCHEMA_LIMITS.MAX_LENGTHS.phone),
    address: clampString(profile.address, SCHEMA_LIMITS.MAX_LENGTHS.senderAddress),
    taxId: clampString(profile.taxId, SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId),
    paymentInstructions: clampString(
      profile.paymentInstructions,
      SCHEMA_LIMITS.MAX_LENGTHS.paymentInstructions
    ),
    defaultCurrency: sanitizeCurrency(profile.defaultCurrency),
    defaultTaxRate: Math.min(100, Math.max(0, Number(profile.defaultTaxRate) || 0)),
    defaultTemplate: sanitizeTemplate(profile.defaultTemplate),
    defaultAccentColor: sanitizeAccentColor(profile.defaultAccentColor),
  };

  try {
    const ref = doc(db, 'users', uid, 'profile', 'business');
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Local Workspace Persistence (before Google Sign-In)
function createInitialSampleClients(): ClientRecord[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample_cli_kestrel',
      name: 'Claire Takahashi',
      company: 'Kestrel Robotics',
      email: 'ap@kestrelrobotics.io',
      phone: '+1 (206) 555-0148',
      address: '2100 Westlake Ave N\nSeattle, WA 98109',
      taxId: '',
      notes: 'Net 30 preferred. Send PDF to AP alias.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_cli_halcyon',
      name: 'David Alverez',
      company: 'Halcyon FinTech',
      email: 'finance@halcyonpay.com',
      phone: '+1 (212) 555-0173',
      address: '750 Lexington Ave, Fl 14\nNew York, NY 10022',
      taxId: '',
      notes: 'Quarterly UX retainer client.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_cli_vespera',
      name: 'Hannah Lindqvist',
      company: 'Vespera BioLabs',
      email: 'accounts@vesperabio.org',
      phone: '+1 (617) 555-0129',
      address: '400 Technology Square\nCambridge, MA 02139',
      taxId: '',
      notes: 'Direct ACH settlement.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createInitialSampleInvoices(profile: BusinessProfile): InvoiceData[] {
  const today = getTodayIso();
  const buildSample = (
    id: string,
    invoiceNumber: string,
    status: InvoiceStatus,
    issueOffsetDays: number,
    dueOffsetDays: number,
    clientId: string,
    clientName: string,
    clientCompany: string,
    clientEmail: string,
    clientAddress: string,
    itemsRaw: Array<{ description: string; quantity: number; rate: number }>,
    discountType: 'percent' | 'fixed',
    discountValue: number,
    taxRate: number,
    paidDate = '',
    paymentMethod: InvoiceData['paymentMethod'] = '',
    paymentReference = ''
  ): InvoiceData => {
    const issueDate = addDaysIso(today, issueOffsetDays);
    const dueDate = addDaysIso(today, dueOffsetDays);
    const items: LineItem[] = itemsRaw.map((raw, idx) => ({
      id: `${id}_item_${idx + 1}`,
      description: raw.description,
      quantity: raw.quantity,
      rate: raw.rate,
      amount: raw.quantity * raw.rate,
      sortOrder: idx,
    }));
    const totals = computeInvoiceTotals(items, discountType, discountValue, taxRate, 'USD');
    return {
      id,
      invoiceNumber,
      status,
      currency: 'USD',
      issueDate,
      dueDate,
      paidDate,
      paymentMethod,
      paymentReference,
      template: profile.defaultTemplate || 'classic',
      accentColor: profile.defaultAccentColor || '#1D4ED8',
      clientId,
      senderName: profile.businessName,
      senderEmail: profile.email,
      senderAddress: profile.address,
      senderTaxId: profile.taxId,
      clientName,
      clientCompany,
      clientEmail,
      clientAddress,
      discountType,
      discountValue,
      taxRate,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: totals.items.length,
      items: totals.items,
      notes: 'Thank you for partnering with us on this engagement.',
      paymentTerms: profile.paymentInstructions,
      createdAt: `${issueDate}T10:00:00.000Z`,
      updatedAt: `${issueDate}T12:00:00.000Z`,
    };
  };

  return [
    buildSample(
      'sample_inv_16',
      'INV-2026-016',
      'draft',
      0,
      30,
      'sample_cli_kestrel',
      'Claire Takahashi',
      'Kestrel Robotics',
      'ap@kestrelrobotics.io',
      '2100 Westlake Ave N\nSeattle, WA 98109',
      [
        { description: 'Design System Audit & Component Specifications', quantity: 14, rate: 145 },
        { description: 'Interactive Telemetry Prototype (Figma + React)', quantity: 1, rate: 1850 },
      ],
      'percent',
      0,
      8.5
    ),
    buildSample(
      'sample_inv_15',
      'INV-2026-015',
      'sent',
      -12,
      18,
      'sample_cli_halcyon',
      'David Alverez',
      'Halcyon FinTech',
      'finance@halcyonpay.com',
      '750 Lexington Ave, Fl 14\nNew York, NY 10022',
      [
        { description: 'Customer Onboarding Flow UX Overhaul', quantity: 24, rate: 150 },
        { description: 'Responsive Checkout UI & Accessibility QA', quantity: 12, rate: 150 },
      ],
      'fixed',
      300,
      0
    ),
    buildSample(
      'sample_inv_14',
      'INV-2026-014',
      'paid',
      -34,
      -4,
      'sample_cli_vespera',
      'Hannah Lindqvist',
      'Vespera BioLabs',
      'accounts@vesperabio.org',
      '400 Technology Square\nCambridge, MA 02139',
      [
        { description: 'Brand Identity Refresh & Editorial Guidelines', quantity: 1, rate: 4200 },
        { description: 'Investor Deck Visual Architecture (24 slides)', quantity: 1, rate: 1600 },
      ],
      'percent',
      5,
      0,
      addDaysIso(today, -10),
      'bank_transfer',
      'ACH-88412'
    ),
    buildSample(
      'sample_inv_13',
      'INV-2026-013',
      'paid',
      -68,
      -38,
      'sample_cli_halcyon',
      'David Alverez',
      'Halcyon FinTech',
      'finance@halcyonpay.com',
      '750 Lexington Ave, Fl 14\nNew York, NY 10022',
      [
        { description: 'Product Architecture Discovery & Wireframes', quantity: 20, rate: 145 },
      ],
      'percent',
      0,
      0,
      addDaysIso(today, -45),
      'bank_transfer',
      'ACH-87104'
    ),
    buildSample(
      'sample_inv_12',
      'INV-2026-012',
      'paid',
      -96,
      -66,
      'sample_cli_kestrel',
      'Claire Takahashi',
      'Kestrel Robotics',
      'ap@kestrelrobotics.io',
      '2100 Westlake Ave N\nSeattle, WA 98109',
      [
        { description: 'Marketing Site Refresh & Motion Specs', quantity: 1, rate: 3400 },
      ],
      'percent',
      0,
      8.5,
      addDaysIso(today, -74),
      'card',
      'STR-9921'
    ),
  ];
}

export function loadLocalProfile(): BusinessProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      return { ...createDefaultBusinessProfile(), ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultBusinessProfile();
}

export function saveLocalProfile(profile: BusinessProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalClients(): ClientRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_CLIENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const samples = createInitialSampleClients();
    localStorage.setItem(LOCAL_CLIENTS_KEY, JSON.stringify(samples));
    return samples;
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveLocalClients(clients: ClientRecord[]): void {
  try {
    localStorage.setItem(LOCAL_CLIENTS_KEY, JSON.stringify(clients));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalInvoices(): InvoiceData[] {
  try {
    const raw = localStorage.getItem(LOCAL_INVOICES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((inv: Partial<InvoiceData>) => ({
          ...inv,
          paidDate: inv.paidDate ?? '',
          paymentMethod: inv.paymentMethod ?? '',
          paymentReference: inv.paymentReference ?? '',
          template: sanitizeTemplate(inv.template),
          accentColor: sanitizeAccentColor(inv.accentColor),
          clientId: inv.clientId ?? '',
        })) as InvoiceData[];
      }
    }
    if (!localStorage.getItem(LOCAL_SEEDED_KEY)) {
      const samples = createInitialSampleInvoices(loadLocalProfile());
      localStorage.setItem(LOCAL_INVOICES_KEY, JSON.stringify(samples));
      localStorage.setItem(LOCAL_SEEDED_KEY, '1');
      return samples;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveLocalInvoices(invoices: InvoiceData[]): void {
  try {
    localStorage.setItem(LOCAL_INVOICES_KEY, JSON.stringify(invoices));
    localStorage.setItem(LOCAL_SEEDED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}
