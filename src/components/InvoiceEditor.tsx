import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Lock,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import {
  addDaysIso,
  BusinessProfile,
  clampString,
  computeInvoiceTotals,
  CURRENCY_META,
  CurrencyCode,
  DiscountType,
  formatMoney,
  generateId,
  InvoiceData,
  InvoiceStatus,
  LineItem,
  SCHEMA_LIMITS,
} from '../types/invoice';
import { exportInvoiceToPdf } from '../lib/pdfExport';
import { InvoicePreview } from './InvoicePreview';
import { StatusBadge } from './StatusBadge';

interface InvoiceEditorProps {
  invoice: InvoiceData;
  isNew: boolean;
  isCloudLockedPaid: boolean;
  profile: BusinessProfile;
  isSaving: boolean;
  onBack: () => void;
  onSave: (invoice: InvoiceData) => Promise<void>;
  onDuplicateAsDraft: (invoice: InvoiceData) => void;
}

export function InvoiceEditor({
  invoice: initialInvoice,
  isNew,
  isCloudLockedPaid,
  profile,
  isSaving,
  onBack,
  onSave,
  onDuplicateAsDraft,
}: InvoiceEditorProps) {
  const [draft, setDraft] = useState<InvoiceData>(initialInvoice);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [isDirty, setIsDirty] = useState(isNew);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const liveInvoice = useMemo(() => {
    const totals = computeInvoiceTotals(
      draft.items,
      draft.discountType,
      draft.discountValue,
      draft.taxRate,
      draft.currency
    );
    return {
      ...draft,
      items: totals.items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: totals.items.length,
    };
  }, [draft]);

  const updateField = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => {
    if (isCloudLockedPaid) return;
    setIsDirty(true);
    setSaveFeedback(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    if (isCloudLockedPaid) return;
    setIsDirty(true);
    setSaveFeedback(null);
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    if (isCloudLockedPaid) return;
    if (draft.items.length >= SCHEMA_LIMITS.MAX_LINE_ITEMS) return;
    setIsDirty(true);
    setSaveFeedback(null);
    const nextItem: LineItem = {
      id: generateId('item'),
      description: '',
      quantity: 1,
      rate: 0,
      amount: 0,
      sortOrder: draft.items.length,
    };
    setDraft((prev) => ({ ...prev, items: [...prev.items, nextItem] }));
  };

  const removeItem = (id: string) => {
    if (isCloudLockedPaid) return;
    setIsDirty(true);
    setSaveFeedback(null);
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    if (isCloudLockedPaid) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draft.items.length) return;
    setIsDirty(true);
    setSaveFeedback(null);
    setDraft((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, items: next };
    });
  };

  const applyProfileDefaults = () => {
    if (isCloudLockedPaid) return;
    setIsDirty(true);
    setSaveFeedback(null);
    setDraft((prev) => ({
      ...prev,
      senderName: profile.businessName || profile.senderName,
      senderEmail: profile.email,
      senderAddress: profile.address,
      senderTaxId: profile.taxId,
      paymentTerms: profile.paymentInstructions || prev.paymentTerms,
    }));
  };

  const handleSave = async () => {
    await onSave(liveInvoice);
    setIsDirty(false);
    setSaveFeedback('Saved');
    window.setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPdf = () => {
    exportInvoiceToPdf(liveInvoice);
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500 transition-colors';

  const labelClass = 'block text-xs font-medium text-slate-600 mb-1.5';

  return (
    <div className="flex flex-col min-h-[calc(100vh-57px)]">
      {/* Editor Contextual Action Strip */}
      <div className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Invoices</span>
          </button>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-mono text-sm font-semibold text-slate-900 truncate">
            {liveInvoice.invoiceNumber || 'New Invoice'}
          </span>
          <StatusBadge status={liveInvoice.status} />
          {isDirty && !isCloudLockedPaid && (
            <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
              Unsaved changes
            </span>
          )}
          {saveFeedback && (
            <span className="text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
              {saveFeedback}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Status Segmented Control */}
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
            role="group"
            aria-label="Invoice status"
          >
            {(['draft', 'sent', 'paid'] as InvoiceStatus[]).map((statusOption) => {
              const active = draft.status === statusOption;
              return (
                <button
                  key={statusOption}
                  type="button"
                  disabled={isCloudLockedPaid}
                  onClick={() => updateField('status', statusOption)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {statusOption}
                </button>
              );
            })}
          </div>

          {isCloudLockedPaid ? (
            <button
              type="button"
              onClick={() => onDuplicateAsDraft(liveInvoice)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate as Draft</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Invoice'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Paid Lock Banner */}
      {isCloudLockedPaid && (
        <div className="no-print bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>
              Paid invoices are locked to preserve financial records. You can still export PDF or duplicate this invoice as a new draft.
            </span>
          </div>
        </div>
      )}

      {/* Mobile Edit/Preview Switcher */}
      <div className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2">
        <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 w-full">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mobileTab === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Edit Details
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mobileTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Live Preview
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Invoice Form */}
        <section
          aria-label="Invoice form"
          className={`no-print lg:col-span-6 bg-white lg:border-r border-slate-200 p-5 sm:p-7 space-y-8 ${
            mobileTab === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Section 1: Invoice Details */}
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Invoice details
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="inv-number" className={labelClass}>
                  Invoice number
                </label>
                <input
                  id="inv-number"
                  type="text"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.invoiceNumber}
                  value={draft.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  placeholder="INV-2026-001"
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="inv-currency" className={labelClass}>
                  Currency
                </label>
                <select
                  id="inv-currency"
                  disabled={isCloudLockedPaid}
                  value={draft.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                  className={inputClass}
                >
                  {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_META[code].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-issue-date" className={labelClass}>
                  Issue date
                </label>
                <input
                  id="inv-issue-date"
                  type="date"
                  disabled={isCloudLockedPaid}
                  value={draft.issueDate}
                  onChange={(e) => updateField('issueDate', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="inv-due-date" className="text-xs font-medium text-slate-600">
                    Due date
                  </label>
                  {!isCloudLockedPaid && (
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <button
                        type="button"
                        onClick={() => updateField('dueDate', addDaysIso(draft.issueDate, 15))}
                        className="hover:text-blue-700 underline-offset-2 hover:underline cursor-pointer"
                      >
                        Net 15
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => updateField('dueDate', addDaysIso(draft.issueDate, 30))}
                        className="hover:text-blue-700 underline-offset-2 hover:underline cursor-pointer"
                      >
                        Net 30
                      </button>
                    </div>
                  )}
                </div>
                <input
                  id="inv-due-date"
                  type="date"
                  disabled={isCloudLockedPaid}
                  value={draft.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Section 2: Sender & Client */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* From */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900">From</h2>
                {!isCloudLockedPaid && (
                  <button
                    type="button"
                    onClick={applyProfileDefaults}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline underline-offset-2 cursor-pointer"
                  >
                    Use profile defaults
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="sender-name" className={labelClass}>
                  Business or freelancer name
                </label>
                <input
                  id="sender-name"
                  type="text"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderName}
                  value={draft.senderName}
                  onChange={(e) =>
                    updateField(
                      'senderName',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderName)
                    )
                  }
                  placeholder="Alex Mercer Studio"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="sender-email" className={labelClass}>
                  Email
                </label>
                <input
                  id="sender-email"
                  type="email"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderEmail}
                  value={draft.senderEmail}
                  onChange={(e) =>
                    updateField(
                      'senderEmail',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderEmail)
                    )
                  }
                  placeholder="billing@studio.co"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="sender-address" className={labelClass}>
                  Address
                </label>
                <textarea
                  id="sender-address"
                  rows={2}
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderAddress}
                  value={draft.senderAddress}
                  onChange={(e) =>
                    updateField(
                      'senderAddress',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderAddress)
                    )
                  }
                  placeholder="Street, City, Postal Code"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="sender-tax-id" className={labelClass}>
                  Tax ID / VAT (optional)
                </label>
                <input
                  id="sender-tax-id"
                  type="text"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId}
                  value={draft.senderTaxId}
                  onChange={(e) =>
                    updateField(
                      'senderTaxId',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId)
                    )
                  }
                  placeholder="EIN 84-2910482"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Bill To */}
            <div className="space-y-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">Bill to</h2>

              <div>
                <label htmlFor="client-company" className={labelClass}>
                  Client company
                </label>
                <input
                  id="client-company"
                  type="text"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.clientCompany}
                  value={draft.clientCompany}
                  onChange={(e) =>
                    updateField(
                      'clientCompany',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.clientCompany)
                    )
                  }
                  placeholder="Northwind Labs"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="client-name" className={labelClass}>
                  Contact name
                </label>
                <input
                  id="client-name"
                  type="text"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.clientName}
                  value={draft.clientName}
                  onChange={(e) =>
                    updateField(
                      'clientName',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.clientName)
                    )
                  }
                  placeholder="Marcus Chen"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="client-email" className={labelClass}>
                  Client email
                </label>
                <input
                  id="client-email"
                  type="email"
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.clientEmail}
                  value={draft.clientEmail}
                  onChange={(e) =>
                    updateField(
                      'clientEmail',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.clientEmail)
                    )
                  }
                  placeholder="accounts@northwindlabs.io"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="client-address" className={labelClass}>
                  Client billing address
                </label>
                <textarea
                  id="client-address"
                  rows={2}
                  disabled={isCloudLockedPaid}
                  maxLength={SCHEMA_LIMITS.MAX_LENGTHS.clientAddress}
                  value={draft.clientAddress}
                  onChange={(e) =>
                    updateField(
                      'clientAddress',
                      clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.clientAddress)
                    )
                  }
                  placeholder="880 Market St, San Francisco, CA 94102"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Section 3: Line Items */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">Line items</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {liveInvoice.items.length} {liveInvoice.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {/* Column Headers (Desktop) */}
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-slate-500 px-1">
                <div className="sm:col-span-5">Description</div>
                <div className="sm:col-span-2 text-right">Qty</div>
                <div className="sm:col-span-2 text-right">Rate</div>
                <div className="sm:col-span-2 text-right">Amount</div>
                <div className="sm:col-span-1" />
              </div>

              {liveInvoice.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start sm:items-center py-2 sm:py-1 border-b sm:border-b-0 border-slate-100"
                >
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      disabled={isCloudLockedPaid}
                      maxLength={SCHEMA_LIMITS.MAX_LENGTHS.itemDescription}
                      aria-label={`Item ${idx + 1} description`}
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.id, {
                          description: clampString(
                            e.target.value,
                            SCHEMA_LIMITS.MAX_LENGTHS.itemDescription
                          ),
                        })
                      }
                      placeholder="Design, development, consulting..."
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:contents gap-2">
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        disabled={isCloudLockedPaid}
                        aria-label={`Item ${idx + 1} quantity`}
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(item.id, {
                            quantity: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className={`${inputClass} text-right font-mono tabular-nums`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        disabled={isCloudLockedPaid}
                        aria-label={`Item ${idx + 1} rate`}
                        value={item.rate}
                        onChange={(e) =>
                          updateItem(item.id, {
                            rate: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className={`${inputClass} text-right font-mono tabular-nums`}
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-end px-2 py-2 text-sm font-mono tabular-nums font-medium text-slate-900">
                      {formatMoney(item.amount, liveInvoice.currency)}
                    </div>
                  </div>

                  <div className="sm:col-span-1 flex items-center justify-end gap-0.5">
                    {!isCloudLockedPaid && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          title="Move up"
                          aria-label="Move item up"
                          className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === liveInvoice.items.length - 1}
                          title="Move down"
                          aria-label="Move item down"
                          className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          title="Remove item"
                          aria-label="Remove item"
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!isCloudLockedPaid && (
              <button
                type="button"
                onClick={addItem}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add line item</span>
              </button>
            )}
          </div>

          <hr className="border-slate-200" />

          {/* Section 4: Discounts, Tax & Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Discount & tax
              </h2>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="inv-discount" className="text-xs font-medium text-slate-600">
                    Discount
                  </label>
                  <div className="inline-flex p-0.5 bg-slate-100 rounded-md border border-slate-200">
                    {(['percent', 'fixed'] as DiscountType[]).map((dt) => (
                      <button
                        key={dt}
                        type="button"
                        disabled={isCloudLockedPaid}
                        onClick={() => updateField('discountType', dt)}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                          draft.discountType === dt
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {dt === 'percent' ? '%' : CURRENCY_META[draft.currency].symbol}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="inv-discount"
                  type="number"
                  min={0}
                  max={draft.discountType === 'percent' ? 100 : undefined}
                  step="any"
                  disabled={isCloudLockedPaid}
                  value={draft.discountValue}
                  onChange={(e) =>
                    updateField('discountValue', Math.max(0, parseFloat(e.target.value) || 0))
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="inv-tax" className={labelClass}>
                  Tax rate (%)
                </label>
                <input
                  id="inv-tax"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  disabled={isCloudLockedPaid}
                  value={draft.taxRate}
                  onChange={(e) =>
                    updateField(
                      'taxRate',
                      Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))
                    )
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(liveInvoice.subtotal, liveInvoice.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums text-slate-900">
                  -{formatMoney(liveInvoice.discountAmount, liveInvoice.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Tax ({liveInvoice.taxRate}%)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(liveInvoice.taxAmount, liveInvoice.currency)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-baseline justify-between">
                <span className="font-semibold text-slate-900">Total</span>
                <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
                  {formatMoney(liveInvoice.total, liveInvoice.currency)}
                </span>
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Section 5: Payment Terms & Notes */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="inv-terms" className={labelClass}>
                Payment terms & instructions
              </label>
              <textarea
                id="inv-terms"
                rows={2}
                disabled={isCloudLockedPaid}
                maxLength={SCHEMA_LIMITS.MAX_LENGTHS.paymentTerms}
                value={draft.paymentTerms}
                onChange={(e) =>
                  updateField(
                    'paymentTerms',
                    clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.paymentTerms)
                  )
                }
                placeholder="Net 30 via ACH or wire transfer."
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="inv-notes" className={labelClass}>
                Notes to client
              </label>
              <textarea
                id="inv-notes"
                rows={2}
                disabled={isCloudLockedPaid}
                maxLength={SCHEMA_LIMITS.MAX_LENGTHS.notes}
                value={draft.notes}
                onChange={(e) =>
                  updateField(
                    'notes',
                    clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.notes)
                  )
                }
                placeholder="Thank you for your business."
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Right: Live Print-Ready Invoice Preview */}
        <section
          aria-label="Live invoice preview"
          className={`lg:col-span-6 bg-slate-100/80 p-5 sm:p-7 ${
            mobileTab === 'edit' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="lg:sticky lg:top-6 space-y-4">
            <div className="no-print flex items-center justify-between gap-4">
              <p className="text-xs font-medium text-slate-600">
                Print-ready preview · A4
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export PDF</span>
                </button>
              </div>
            </div>

            <InvoicePreview invoice={liveInvoice} />
          </div>
        </section>
      </div>
    </div>
  );
}
