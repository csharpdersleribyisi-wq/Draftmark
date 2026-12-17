import { AlertCircle, CheckCircle2, FileEdit, Send } from 'lucide-react';
import { InvoiceStatus } from '../types/invoice';

interface StatusBadgeProps {
  status: InvoiceStatus;
  overdue?: boolean;
}

export function StatusBadge({ status, overdue = false }: StatusBadgeProps) {
  if (overdue && status === 'sent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Overdue</span>
      </span>
    );
  }

  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Paid</span>
      </span>
    );
  }

  if (status === 'sent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap shrink-0">
        <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Sent</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
      <FileEdit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Draft</span>
    </span>
  );
}
