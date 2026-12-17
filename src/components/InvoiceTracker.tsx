import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FilePlus2,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CurrencyCode,
  formatDisplayDate,
  formatMoney,
  InvoiceData,
  InvoiceStatus,
  isInvoiceOverdue,
} from '../types/invoice';
import { StatusBadge } from './StatusBadge';

type StatusFilter = 'all' | InvoiceStatus;

interface InvoiceTrackerProps {
  invoices: InvoiceData[];
  isLoading: boolean;
  defaultCurrency: CurrencyCode;
  busyInvoiceId: string | null;
  onCreateNew: () => void;
  onOpenInvoice: (invoice: InvoiceData) => void;
  onTransitionStatus: (invoice: InvoiceData, nextStatus: InvoiceStatus) => void;
  onExportPdf: (invoice: InvoiceData) => void;
  onDuplicate: (invoice: InvoiceData) => void;
  onDelete: (invoice: InvoiceData) => void;
}

export function InvoiceTracker({
  invoices,
  isLoading,
  defaultCurrency,
  busyInvoiceId,
  onCreateNew,
  onOpenInvoice,
  onTransitionStatus,
  onExportPdf,
  onDuplicate,
  onDelete,
}: InvoiceTrackerProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const counts = { all: invoices.length, draft: 0, sent: 0, paid: 0, overdue: 0 };
    const totalsByStatus: Record<InvoiceStatus, Record<string, number>> = {
      draft: {},
      sent: {},
      paid: {},
    };

    for (const inv of invoices) {
      counts[inv.status] += 1;
      if (isInvoiceOverdue(inv)) counts.overdue += 1;
      const cur = inv.currency || defaultCurrency;
      totalsByStatus[inv.status][cur] = (totalsByStatus[inv.status][cur] || 0) + inv.total;
    }

    const formatTotals = (map: Record<string, number>) => {
      const entries = Object.entries(map);
      if (entries.length === 0) return formatMoney(0, defaultCurrency);
      const primary = map[defaultCurrency] !== undefined ? defaultCurrency : entries[0][0];
      const primaryFormatted = formatMoney(map[primary], primary as CurrencyCode);
      if (entries.length === 1) return primaryFormatted;
      return `${primaryFormatted} (+${entries.length - 1} cur.)`;
    };

    return {
      counts,
      paidTotal: formatTotals(totalsByStatus.paid),
      sentTotal: formatTotals(totalsByStatus.sent),
      draftTotal: formatTotals(totalsByStatus.draft),
    };
  }, [invoices, defaultCurrency]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.clientCompany.toLowerCase().includes(q) ||
        inv.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, searchQuery]);

  const filterTabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: metrics.counts.all },
    { key: 'draft', label: 'Draft', count: metrics.counts.draft },
    { key: 'sent', label: 'Sent', count: metrics.counts.sent },
    { key: 'paid', label: 'Paid', count: metrics.counts.paid },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Invoice tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, send, and monitor freelance invoices from draft to payment.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Invoice</span>
        </button>
      </div>

      {/* Summary Metrics Strip — single flat surface with hairline dividers */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Collected (Paid)</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.paidTotal}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.counts.paid} {metrics.counts.paid === 1 ? 'invoice' : 'invoices'} paid
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Awaiting payment (Sent)</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.sentTotal}
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              {metrics.counts.sent} {metrics.counts.sent === 1 ? 'invoice' : 'invoices'} sent
            </span>
            {metrics.counts.overdue > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-red-700">
                  {metrics.counts.overdue} overdue
                </span>
              </>
            )}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Unbilled (Draft)</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.draftTotal}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.counts.draft} {metrics.counts.draft === 1 ? 'draft' : 'drafts'} in progress
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter invoices by status"
        >
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoice # or client..."
            aria-label="Search invoices"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
              >
                <div className="flex items-center gap-4">
                  <div className="h-4 w-24 bg-slate-200 rounded" />
                  <div className="h-4 w-40 bg-slate-100 rounded" />
                </div>
                <div className="h-4 w-20 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h2 className="font-display text-base font-semibold text-slate-900">
              No invoices yet
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              Create your first invoice with live print-ready preview, automatic totals, and PDF export.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create First Invoice</span>
            </button>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No matching invoices</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query or switching the status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 sm:px-5 font-medium">Invoice</th>
                  <th className="py-3 px-4 font-medium">Client</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">Issued</th>
                  <th className="py-3 px-4 font-medium hidden sm:table-cell">Due</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 sm:px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInvoices.map((inv) => {
                  const overdue = isInvoiceOverdue(inv);
                  const isBusy = busyInvoiceId === inv.id;
                  const isConfirmingDelete = confirmDeleteId === inv.id;

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="py-3 px-4 sm:px-5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(inv)}
                          className="font-mono text-xs font-semibold text-slate-900 hover:text-blue-700 hover:underline underline-offset-2 cursor-pointer"
                        >
                          {inv.invoiceNumber || 'Untitled'}
                        </button>
                      </td>

                      <td className="py-3 px-4 min-w-[180px]">
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(inv)}
                          className="text-left block w-full cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 truncate max-w-[240px]">
                            {inv.clientCompany || inv.clientName || 'Unnamed Client'}
                          </div>
                          {inv.clientCompany && inv.clientName && (
                            <div className="text-xs text-slate-500 truncate max-w-[240px]">
                              {inv.clientName}
                            </div>
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(inv.issueDate)}
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={overdue ? 'text-red-700 font-medium' : 'text-slate-600'}>
                          {formatDisplayDate(inv.dueDate)}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={inv.status} overdue={overdue} />
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-sm font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMoney(inv.total, inv.currency)}
                      </td>

                      <td className="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {inv.status === 'draft' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onTransitionStatus(inv, 'sent')}
                              className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              Mark Sent
                            </button>
                          )}

                          {inv.status === 'sent' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onTransitionStatus(inv, 'paid')}
                              className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onExportPdf(inv)}
                            title="Export PDF"
                            aria-label={`Export ${inv.invoiceNumber} to PDF`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDuplicate(inv)}
                            title="Duplicate as Draft"
                            aria-label={`Duplicate ${inv.invoiceNumber}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  onDelete(inv);
                                }}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(inv.id)}
                              title="Delete invoice"
                              aria-label={`Delete ${inv.invoiceNumber}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
