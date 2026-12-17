import { jsPDF } from 'jspdf';
import { formatDisplayDate, formatMoney, InvoiceData } from '../types/invoice';

export function exportInvoiceToPdf(invoice: InvoiceData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // Header: Sender Info (left) & Invoice Meta (right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42); // Slate 900
  doc.text(invoice.senderName || 'Freelance Studio', margin, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text('INVOICE', pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105); // Slate 600

  let leftY = y;
  if (invoice.senderEmail) {
    doc.text(invoice.senderEmail, margin, leftY);
    leftY += 4.5;
  }
  if (invoice.senderAddress) {
    const addrLines = doc.splitTextToSize(invoice.senderAddress, 85);
    doc.text(addrLines, margin, leftY);
    leftY += addrLines.length * 4.5;
  }
  if (invoice.senderTaxId) {
    doc.text(`Tax ID: ${invoice.senderTaxId}`, margin, leftY);
    leftY += 4.5;
  }

  let rightY = y;
  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.invoiceNumber || 'INV-001', pageWidth - margin, rightY, { align: 'right' });
  rightY += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Status: ${invoice.status.toUpperCase()}`, pageWidth - margin, rightY, { align: 'right' });
  rightY += 4.5;
  doc.text(`Issued: ${formatDisplayDate(invoice.issueDate)}`, pageWidth - margin, rightY, { align: 'right' });
  rightY += 4.5;
  doc.text(`Due: ${formatDisplayDate(invoice.dueDate)}`, pageWidth - margin, rightY, { align: 'right' });
  rightY += 4.5;

  y = Math.max(leftY, rightY) + 6;

  // Hairline divider
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Bill To Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139); // Slate 500
  doc.text('BILL TO', margin, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const clientHeadline = invoice.clientCompany || invoice.clientName || 'Client Name';
  doc.text(clientHeadline, margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  if (invoice.clientCompany && invoice.clientName) {
    doc.text(`Attn: ${invoice.clientName}`, margin, y);
    y += 4.5;
  }
  if (invoice.clientEmail) {
    doc.text(invoice.clientEmail, margin, y);
    y += 4.5;
  }
  if (invoice.clientAddress) {
    const clientAddrLines = doc.splitTextToSize(invoice.clientAddress, 95);
    doc.text(clientAddrLines, margin, y);
    y += clientAddrLines.length * 4.5;
  }

  y += 8;

  // Line Items Table Header
  const colDescX = margin + 2;
  const colQtyX = margin + contentWidth * 0.60;
  const colRateX = margin + contentWidth * 0.78;
  const colAmountX = pageWidth - margin - 2;

  doc.setFillColor(248, 250, 252); // Slate 50
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  doc.line(margin, y + 8, pageWidth - margin, y + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('DESCRIPTION', colDescX, y + 5.3);
  doc.text('QTY', colQtyX, y + 5.3, { align: 'right' });
  doc.text('RATE', colRateX, y + 5.3, { align: 'right' });
  doc.text('AMOUNT', colAmountX, y + 5.3, { align: 'right' });

  y += 8;

  // Line Items Rows
  const items = invoice.items.length > 0 ? invoice.items : [];
  for (const item of items) {
    const descLines = doc.splitTextToSize(item.description || 'Service item', contentWidth * 0.50);
    const rowHeight = Math.max(8.5, descLines.length * 4.5 + 4);
    ensureSpace(rowHeight + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(descLines, colDescX, y + 5.3);

    doc.setFont('courier', 'normal');
    doc.setFontSize(9.5);
    doc.text(String(item.quantity), colQtyX, y + 5.3, { align: 'right' });
    doc.text(formatMoney(item.rate, invoice.currency), colRateX, y + 5.3, { align: 'right' });
    doc.setFont('courier', 'bold');
    doc.text(formatMoney(item.amount, invoice.currency), colAmountX, y + 5.3, { align: 'right' });

    y += rowHeight;
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y, pageWidth - margin, y);
  }

  y += 8;
  ensureSpace(36);

  // Totals Summary (right-aligned block)
  const summaryLabelX = margin + contentWidth * 0.58;
  const summaryValueX = pageWidth - margin - 2;

  const drawSummaryRow = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9.5);
    doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    doc.text(label, summaryLabelX, y);

    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, summaryValueX, y, { align: 'right' });
    y += bold ? 7 : 5.5;
  };

  drawSummaryRow('Subtotal', formatMoney(invoice.subtotal, invoice.currency));

  if (invoice.discountAmount > 0) {
    const discountLabel =
      invoice.discountType === 'percent'
        ? `Discount (${invoice.discountValue}%)`
        : 'Discount';
    drawSummaryRow(discountLabel, `-${formatMoney(invoice.discountAmount, invoice.currency)}`);
  }

  if (invoice.taxRate > 0 || invoice.taxAmount > 0) {
    drawSummaryRow(`Tax (${invoice.taxRate}%)`, formatMoney(invoice.taxAmount, invoice.currency));
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(summaryLabelX, y - 2, pageWidth - margin, y - 2);
  y += 3;
  drawSummaryRow('Total Due', formatMoney(invoice.total, invoice.currency), true);

  // Notes & Payment Terms
  if (invoice.notes || invoice.paymentTerms) {
    y += 8;
    ensureSpace(30);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;

    if (invoice.paymentTerms) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('PAYMENT TERMS', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const termsLines = doc.splitTextToSize(invoice.paymentTerms, contentWidth);
      doc.text(termsLines, margin, y);
      y += termsLines.length * 4.5 + 5;
    }

    if (invoice.notes) {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('NOTES', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const notesLines = doc.splitTextToSize(invoice.notes, contentWidth);
      doc.text(notesLines, margin, y);
    }
  }

  const filename = `${(invoice.invoiceNumber || 'invoice').replace(/[^A-Za-z0-9\-_]/g, '_')}.pdf`;
  doc.save(filename);
}
