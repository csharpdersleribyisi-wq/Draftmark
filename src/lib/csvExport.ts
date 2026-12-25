import { InvoiceData, PAYMENT_METHOD_LABELS } from '../types/invoice';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportInvoicesToCsv(invoices: InvoiceData[], filename = 'draftmark-invoices.csv'): void {
  const headers = [
    'Invoice Number',
    'Status',
    'Issue Date',
    'Due Date',
    'Paid Date',
    'Payment Method',
    'Payment Reference',
    'Client Company',
    'Client Contact',
    'Client Email',
    'Currency',
    'Subtotal',
    'Discount Type',
    'Discount Value',
    'Discount Amount',
    'Tax Rate (%)',
    'Tax Amount',
    'Total',
    'Layout',
    'Notes',
  ];

  const rows = invoices.map((inv) => [
    inv.invoiceNumber,
    inv.status,
    inv.issueDate,
    inv.dueDate,
    inv.paidDate || '',
    inv.paymentMethod ? PAYMENT_METHOD_LABELS[inv.paymentMethod] : '',
    inv.paymentReference || '',
    inv.clientCompany,
    inv.clientName,
    inv.clientEmail,
    inv.currency,
    inv.subtotal.toFixed(2),
    inv.discountType,
    inv.discountValue,
    inv.discountAmount.toFixed(2),
    inv.taxRate,
    inv.taxAmount.toFixed(2),
    inv.total.toFixed(2),
    inv.template || 'classic',
    inv.notes,
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
