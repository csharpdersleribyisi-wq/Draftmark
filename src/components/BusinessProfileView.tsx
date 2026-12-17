import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  BusinessProfile,
  clampString,
  CURRENCY_META,
  CurrencyCode,
  SCHEMA_LIMITS,
} from '../types/invoice';

interface BusinessProfileViewProps {
  profile: BusinessProfile;
  isSaving: boolean;
  onSave: (profile: BusinessProfile) => Promise<void>;
}

export function BusinessProfileView({
  profile: initialProfile,
  isSaving,
  onSave,
}: BusinessProfileViewProps) {
  const [form, setForm] = useState<BusinessProfile>(initialProfile);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';
  const labelClass = 'block text-xs font-medium text-slate-600 mb-1.5';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Business profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Default sender details, tax rate, and payment instructions applied to new invoices.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bp-business" className={labelClass}>
              Business or studio name
            </label>
            <input
              id="bp-business"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.businessName}
              value={form.businessName}
              onChange={(e) =>
                setForm({
                  ...form,
                  businessName: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.businessName),
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="bp-sender" className={labelClass}>
              Your full name
            </label>
            <input
              id="bp-sender"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderName}
              value={form.senderName}
              onChange={(e) =>
                setForm({
                  ...form,
                  senderName: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderName),
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="bp-email" className={labelClass}>
              Billing email
            </label>
            <input
              id="bp-email"
              type="email"
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderEmail}
              value={form.email}
              onChange={(e) =>
                setForm({
                  ...form,
                  email: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderEmail),
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="bp-phone" className={labelClass}>
              Phone
            </label>
            <input
              id="bp-phone"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.phone}
              value={form.phone}
              onChange={(e) =>
                setForm({
                  ...form,
                  phone: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.phone),
                })
              }
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-address" className={labelClass}>
              Business address
            </label>
            <textarea
              id="bp-address"
              rows={2}
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderAddress}
              value={form.address}
              onChange={(e) =>
                setForm({
                  ...form,
                  address: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderAddress),
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="bp-tax-id" className={labelClass}>
              Tax ID / EIN / VAT
            </label>
            <input
              id="bp-tax-id"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId}
              value={form.taxId}
              onChange={(e) =>
                setForm({
                  ...form,
                  taxId: clampString(e.target.value, SCHEMA_LIMITS.MAX_LENGTHS.senderTaxId),
                })
              }
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bp-currency" className={labelClass}>
                Default currency
              </label>
              <select
                id="bp-currency"
                value={form.defaultCurrency}
                onChange={(e) =>
                  setForm({ ...form, defaultCurrency: e.target.value as CurrencyCode })
                }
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
              <label htmlFor="bp-tax-rate" className={labelClass}>
                Default tax (%)
              </label>
              <input
                id="bp-tax-rate"
                type="number"
                min={0}
                max={100}
                step="any"
                value={form.defaultTaxRate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultTaxRate: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                  })
                }
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-payment" className={labelClass}>
              Default payment instructions
            </label>
            <textarea
              id="bp-payment"
              rows={3}
              maxLength={SCHEMA_LIMITS.MAX_LENGTHS.paymentInstructions}
              value={form.paymentInstructions}
              onChange={(e) =>
                setForm({
                  ...form,
                  paymentInstructions: clampString(
                    e.target.value,
                    SCHEMA_LIMITS.MAX_LENGTHS.paymentInstructions
                  ),
                })
              }
              className={inputClass}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <div>
            {savedNotice && (
              <span className="text-xs font-medium text-emerald-700">
                Profile defaults saved
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
