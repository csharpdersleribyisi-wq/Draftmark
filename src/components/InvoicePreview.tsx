import { formatDisplayDate, formatMoney, InvoiceData } from '../types/invoice';

interface InvoicePreviewProps {
  invoice: InvoiceData;
}

export function InvoicePreview({ invoice }: InvoicePreviewProps) {
  const statusLabel =
    invoice.status === 'paid' ? 'Paid' : invoice.status === 'sent' ? 'Sent' : 'Draft';

  const statusColorClass =
    invoice.status === 'paid'
      ? 'text-emerald-700'
      : invoice.status === 'sent'
        ? 'text-amber-700'
        : 'text-slate-500';

  return (
    <article
      aria-label="Print-ready invoice preview"
      className="print-only-sheet bg-white border border-slate-200 shadow-sm w-full max-w-[760px] mx-auto p-8 sm:p-11 text-slate-900"
    >
      {/* Invoice Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-7 border-b border-slate-200">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 break-words">
            {invoice.senderName || 'Your Business Name'}
          </h2>
          <div className="mt-2 space-y-0.5 text-xs leading-relaxed text-slate-600">
            {invoice.senderEmail && <p className="break-all">{invoice.senderEmail}</p>}
            {invoice.senderAddress && (
              <p className="whitespace-pre-line">{invoice.senderAddress}</p>
            )}
            {invoice.senderTaxId && (
              <p className="pt-1 font-mono text-[11px] text-slate-500">
                Tax ID: {invoice.senderTaxId}
              </p>
            )}
          </div>
        </div>

        <div className="sm:text-right shrink-0">
          <p className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Invoice
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {invoice.invoiceNumber || 'INV-001'}
          </p>
          <div className="mt-3 space-y-1 text-xs text-slate-600 tabular-nums">
            <p>
              <span className="text-slate-400 mr-2">Status</span>
              <span className={`font-medium ${statusColorClass}`}>{statusLabel}</span>
            </p>
            <p>
              <span className="text-slate-400 mr-2">Issued</span>
              <span className="font-mono text-slate-800">
                {formatDisplayDate(invoice.issueDate)}
              </span>
            </p>
            <p>
              <span className="text-slate-400 mr-2">Due</span>
              <span className="font-mono text-slate-800">
                {formatDisplayDate(invoice.dueDate)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Bill To */}
      <div className="py-6">
        <p className="text-xs font-medium text-slate-500">Bill to</p>
        <div className="mt-1.5">
          <p className="text-sm font-semibold text-slate-900">
            {invoice.clientCompany || invoice.clientName || 'Client Name'}
          </p>
          {invoice.clientCompany && invoice.clientName && (
            <p className="text-xs text-slate-700 mt-0.5">Attn: {invoice.clientName}</p>
          )}
          {invoice.clientEmail && (
            <p className="text-xs text-slate-600 mt-0.5 break-all">{invoice.clientEmail}</p>
          )}
          {invoice.clientAddress && (
            <p className="text-xs text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
              {invoice.clientAddress}
            </p>
          )}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
              <th className="py-2.5 px-3 font-medium">Description</th>
              <th className="py-2.5 px-3 font-medium text-right w-20">Qty</th>
              <th className="py-2.5 px-3 font-medium text-right w-28">Rate</th>
              <th className="py-2.5 px-3 font-medium text-right w-32">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {invoice.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 px-3 text-center text-slate-400">
                  Add line items on the left to populate this invoice.
                </td>
              </tr>
            ) : (
              invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-3 text-slate-800 align-top break-words">
                    {item.description || (
                      <span className="text-slate-400 italic">Untitled service item</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 align-top whitespace-nowrap">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 align-top whitespace-nowrap">
                    {formatMoney(item.rate, invoice.currency)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 align-top whitespace-nowrap">
                    {formatMoney(item.amount, invoice.currency)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Totals Summary */}
      <div className="mt-6 flex justify-end">
        <div className="w-full sm:w-72 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatMoney(invoice.subtotal, invoice.currency)}
            </span>
          </div>

          {invoice.discountAmount > 0 && (
            <div className="flex items-center justify-between text-slate-600">
              <span>
                Discount
                {invoice.discountType === 'percent' ? ` (${invoice.discountValue}%)` : ''}
              </span>
              <span className="font-mono tabular-nums text-slate-900">
                -{formatMoney(invoice.discountAmount, invoice.currency)}
              </span>
            </div>
          )}

          {(invoice.taxRate > 0 || invoice.taxAmount > 0) && (
            <div className="flex items-center justify-between text-slate-600">
              <span>Tax ({invoice.taxRate}%)</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatMoney(invoice.taxAmount, invoice.currency)}
              </span>
            </div>
          )}

          <div className="pt-2.5 border-t border-slate-900 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-slate-900">Total due</span>
            <span className="font-mono text-base font-bold tabular-nums text-slate-900">
              {formatMoney(invoice.total, invoice.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Payment Terms & Notes */}
      {(invoice.paymentTerms || invoice.notes) && (
        <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 gap-5 text-xs">
          {invoice.paymentTerms && (
            <div>
              <p className="font-medium text-slate-500">Payment terms</p>
              <p className="mt-1 text-slate-700 whitespace-pre-line leading-relaxed">
                {invoice.paymentTerms}
              </p>
            </div>
          )}
          {invoice.notes && (
            <div>
              <p className="font-medium text-slate-500">Notes</p>
              <p className="mt-1 text-slate-600 whitespace-pre-line leading-relaxed">
                {invoice.notes}
              </p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
