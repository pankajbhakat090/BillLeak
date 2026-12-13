import { jsPDF } from 'jspdf';
import type { AuditReportData } from '../types';
import { LEAK_CATEGORY_LABELS } from '../types';

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  }
}

export function exportUnlockedReportPdf(report: AuditReportData): void {
  if (report.status !== 'unlocked') {
    throw new Error('Unlock this report with 1 credit to download the full PDF savings report.');
  }

  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 52) {
      doc.addPage();
      y = 48;
    }
  };

  // Header band
  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('BillLeak', margin, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text('FORENSIC EXPENSE SAVINGS REPORT', margin, 56);
  doc.text(
    `Prepared for ${report.businessName}  |  Source: ${report.fileName}`,
    margin,
    72
  );

  y = 114;

  // Headline KPI summary block
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, maxWidth, 74, 4, 4, 'FD');

  const colW = maxWidth / 4;
  const kpis = [
    { label: 'Annualized Waste', val: formatMoney(report.estimatedAnnualWaste, report.currency), accent: [220, 38, 38] as [number, number, number] },
    { label: 'Monthly Leak Rate', val: formatMoney(report.estimatedMonthlyWaste, report.currency), accent: [15, 23, 42] as [number, number, number] },
    { label: 'Total Spend Audited', val: formatMoney(report.totalSpend, report.currency), accent: [15, 23, 42] as [number, number, number] },
    { label: 'Verified Findings', val: `${report.findings.length} leaks`, accent: [5, 150, 105] as [number, number, number] },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + 14 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label.toUpperCase(), x, y + 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(k.accent[0], k.accent[1], k.accent[2]);
    doc.text(k.val, x, y + 50);
  });

  y += 96;

  // Executive Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 18, 32);
  doc.text('Executive Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, maxWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 14 + 14;

  // Category Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 18, 32);
  doc.text('Leakage Breakdown by Category', margin, y);
  y += 16;

  report.categoryBreakdown.forEach((cat) => {
    ensureSpace(22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`${cat.label} (${cat.findingCount} ${cat.findingCount === 1 ? 'finding' : 'findings'})`, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(220, 38, 38);
    doc.text(
      `${formatMoney(cat.annualWaste, report.currency)} / yr`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
    y += 18;
  });

  y += 10;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Detailed Findings
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(11, 18, 32);
  doc.text('Detailed Forensic Findings & Action Playbook', margin, y);
  y += 20;

  report.findings.forEach((finding, index) => {
    ensureSpace(150);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(11, 18, 32);
    const titleLines = doc.splitTextToSize(`${index + 1}. ${finding.title}`, maxWidth - 120);
    doc.text(titleLines, margin, y);

    doc.setTextColor(220, 38, 38);
    doc.text(
      `${formatMoney(finding.annualImpact, report.currency)}/yr`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
    y += titleLines.length * 14 + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const catLabel = LEAK_CATEGORY_LABELS[finding.category] || finding.category;
    doc.text(
      `${finding.severity.toUpperCase()} SEVERITY  |  ${catLabel}  |  ${formatMoney(finding.monthlyImpact, report.currency)}/mo`,
      margin,
      y
    );
    y += 14;

    const addSection = (heading: string, content: string) => {
      if (!content) return;
      ensureSpace(40);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(heading, margin, y);
      y += 12;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const wrapped = doc.splitTextToSize(content, maxWidth);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 6;
    };

    addSection('Finding Summary', finding.summary);
    addSection('Forensic Evidence', finding.evidence);
    addSection('Recommended Remediation', finding.actionPlan);
    addSection('Vendor Dispute / Cancellation Script', `"${finding.vendorScript}"`);

    if (finding.affectedTransactions.length > 0) {
      ensureSpace(34 + finding.affectedTransactions.length * 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Flagged Transactions', margin, y);
      y += 13;

      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      finding.affectedTransactions.forEach((tx) => {
        ensureSpace(16);
        const line = `${tx.date}  |  ${tx.vendor.slice(0, 28).padEnd(28, ' ')}  |  ${formatMoney(tx.amount, report.currency)}  ${tx.note ? `(${tx.note.slice(0, 42)})` : ''}`;
        doc.text(line, margin + 6, y);
        y += 13;
      });
      y += 4;
    }

    y += 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
  });

  const safeSlug = report.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`billleak_savings_report_${safeSlug || 'audit'}.pdf`);
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportUnlockedReportCsv(report: AuditReportData): void {
  if (report.status !== 'unlocked') {
    throw new Error('Unlock this report with 1 credit to download the CSV audit pack.');
  }

  const headers = [
    'Finding #',
    'Title',
    'Category',
    'Severity',
    'Monthly Impact',
    'Annual Impact',
    'Summary',
    'Forensic Evidence',
    'Action Plan',
    'Vendor Script',
  ];

  const rows = report.findings.map((f, idx) => [
    idx + 1,
    f.title,
    LEAK_CATEGORY_LABELS[f.category] || f.category,
    f.severity,
    f.monthlyImpact,
    f.annualImpact,
    f.summary,
    f.evidence,
    f.actionPlan,
    f.vendorScript,
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = report.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  link.href = url;
  link.download = `billleak_audit_${safeSlug || 'report'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildShareSummaryText(report: AuditReportData): string {
  const topTwo = report.findings
    .slice(0, 2)
    .map((f) => `- ${f.title} (${formatMoney(f.annualImpact, report.currency)}/yr)`)
    .join('\n');

  return [
    `BillLeak Expense Audit — ${report.businessName}`,
    `Analyzed ${report.transactionCount} transactions (${formatMoney(report.totalSpend, report.currency)} total spend).`,
    `Discovered ${formatMoney(report.estimatedAnnualWaste, report.currency)}/year (${formatMoney(report.estimatedMonthlyWaste, report.currency)}/mo) in recoverable business leaks across ${report.findings.length} findings.`,
    '',
    'Top leaks caught:',
    topTwo,
  ].join('\n');
}
