import * as XLSX from 'xlsx';
import type { ExpenseRow, LedgerPreScan } from '../types';

export interface ParsedSheetResult {
  fileName: string;
  headers: string[];
  rawRows: Record<string, string>[];
  detectedMapping: ColumnMapping;
}

export interface ColumnMapping {
  dateCol: string;
  vendorCol: string;
  descriptionCol: string;
  amountCol: string;
  categoryCol: string;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickBestHeader(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  for (const cand of candidates) {
    const exact = normalized.find((item) => item.norm === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((item) => item.norm.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function detectColumns(headers: string[]): ColumnMapping {
  const dateCol = pickBestHeader(headers, ['date', 'txdate', 'transactiondate', 'posteddate', 'invoicedate', 'time']);
  const vendorCol = pickBestHeader(headers, ['vendor', 'merchant', 'payee', 'supplier', 'counterparty', 'name', 'company']);
  const descriptionCol = pickBestHeader(headers, ['description', 'memo', 'details', 'note', 'lineitem', 'item', 'narrative']);
  const amountCol = pickBestHeader(headers, ['amount', 'debit', 'total', 'cost', 'spend', 'price', 'value', 'usd', 'charge']);
  const categoryCol = pickBestHeader(headers, ['category', 'type', 'department', 'glaccount', 'account', 'group']);

  return {
    dateCol: dateCol || headers[0] || '',
    vendorCol: vendorCol || headers[1] || headers[0] || '',
    descriptionCol: descriptionCol || vendorCol || headers[2] || '',
    amountCol: amountCol || headers[headers.length - 1] || '',
    categoryCol,
  };
}

export function parseCurrencyAmount(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;
  const isParenNegative = str.startsWith('(') && str.endsWith(')');
  const cleaned = str.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return isParenNegative ? -Math.abs(parsed) : parsed;
}

function formatCellDate(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number' && val > 25000 && val < 65000) {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  const s = String(val ?? '').trim();
  if (!s) return 'Unknown';
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return s.slice(0, 24);
}

export async function parseExpenseFile(file: File): Promise<ParsedSheetResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  if (jsonRows.length === 0) {
    throw new Error('No transaction rows were found in this file.');
  }

  const headers = Object.keys(jsonRows[0]).filter((h) => h.trim().length > 0);
  if (headers.length < 2) {
    throw new Error('Could not detect expense columns. Include at least Date, Vendor, and Amount columns.');
  }

  const rawRows = jsonRows.slice(0, 5000).map((row) => {
    const out: Record<string, string> = {};
    for (const h of headers) {
      const val = row[h];
      if (val instanceof Date) {
        out[h] = val.toISOString().slice(0, 10);
      } else {
        out[h] = String(val ?? '').trim();
      }
    }
    return out;
  });

  return {
    fileName: file.name,
    headers,
    rawRows,
    detectedMapping: detectColumns(headers),
  };
}

export function buildLedgerPreScan(
  fileName: string,
  businessName: string,
  rawRows: Record<string, string>[],
  mapping: ColumnMapping
): LedgerPreScan {
  const expenses: ExpenseRow[] = [];
  let negativeCount = 0;
  let positiveCount = 0;

  for (const row of rawRows) {
    const amt = parseCurrencyAmount(row[mapping.amountCol]);
    if (amt === null || amt === 0) continue;
    if (amt < 0) negativeCount += 1;
    else positiveCount += 1;
  }

  // Bank exports often list expenses as negative numbers; credit card / QuickBooks exports list expenses as positive.
  const expensesAreNegative = negativeCount > positiveCount;

  rawRows.forEach((row, idx) => {
    const rawAmt = parseCurrencyAmount(row[mapping.amountCol]);
    if (rawAmt === null || rawAmt === 0) return;

    // Keep expense outflows only
    if (expensesAreNegative && rawAmt > 0) return;
    if (!expensesAreNegative && rawAmt < 0) return;

    const amount = Math.round(Math.abs(rawAmt) * 100) / 100;
    if (amount <= 0) return;

    const vendor = (row[mapping.vendorCol] || row[mapping.descriptionCol] || 'Unknown Vendor').trim();
    const description = (row[mapping.descriptionCol] || vendor).trim();
    const category = (mapping.categoryCol ? row[mapping.categoryCol] : '') || 'Uncategorized';
    const date = formatCellDate(row[mapping.dateCol]);

    expenses.push({
      rowIndex: idx + 1,
      date,
      vendor: vendor.slice(0, 90),
      description: description.slice(0, 140),
      amount,
      category: category.slice(0, 50),
    });
  });

  if (expenses.length === 0) {
    throw new Error('No valid positive expense amounts were detected under the selected Amount column.');
  }

  const totalSpend = Math.round(expenses.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;

  // Date span
  const validDates = expenses
    .map((e) => Date.parse(e.date))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);

  let dateRange = 'Uploaded Period';
  let spanMonths = 3;
  if (validDates.length >= 2) {
    const start = new Date(validDates[0]);
    const end = new Date(validDates[validDates.length - 1]);
    dateRange = `${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`;
    const days = Math.max(1, (validDates[validDates.length - 1] - validDates[0]) / (1000 * 60 * 60 * 24));
    spanMonths = Math.max(1, Math.round((days / 30.4) * 10) / 10);
  } else if (validDates.length === 1) {
    dateRange = new Date(validDates[0]).toISOString().slice(0, 10);
    spanMonths = 1;
  }

  // Top vendors
  const vendorStats = new Map<string, { total: number; count: number; amounts: number[] }>();
  for (const e of expenses) {
    const key = e.vendor;
    const prev = vendorStats.get(key) || { total: 0, count: 0, amounts: [] };
    prev.total = Math.round((prev.total + e.amount) * 100) / 100;
    prev.count += 1;
    prev.amounts.push(e.amount);
    vendorStats.set(key, prev);
  }

  const topVendors = Array.from(vendorStats.entries())
    .map(([vendor, st]) => ({ vendor, total: st.total, count: st.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 20);

  // Suspected duplicates (same vendor + exact amount within 3 days)
  const dupBuckets = new Map<string, { date: string; vendor: string; amount: number; occurrences: number }>();
  const sortedByVendor = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 0; i < sortedByVendor.length; i++) {
    for (let j = i + 1; j < sortedByVendor.length; j++) {
      const a = sortedByVendor[i];
      const b = sortedByVendor[j];
      if (a.vendor.toLowerCase() === b.vendor.toLowerCase() && Math.abs(a.amount - b.amount) < 0.01) {
        const da = Date.parse(a.date);
        const db = Date.parse(b.date);
        const diffDays = Number.isNaN(da) || Number.isNaN(db) ? 0 : Math.abs(db - da) / (1000 * 60 * 60 * 24);
        if (diffDays <= 4) {
          const key = `${a.vendor.toLowerCase()}_${a.amount}_${a.date.slice(0, 7)}`;
          const prev = dupBuckets.get(key);
          if (prev) {
            prev.occurrences += 1;
          } else {
            dupBuckets.set(key, { date: a.date, vendor: a.vendor, amount: a.amount, occurrences: 2 });
          }
        }
      }
    }
  }

  // Suspected recurring vendors (2+ charges)
  const suspectedRecurring = Array.from(vendorStats.entries())
    .filter(([, st]) => st.count >= 2)
    .map(([vendor, st]) => ({
      vendor,
      count: st.count,
      total: st.total,
      avgAmount: Math.round((st.total / st.count) * 100) / 100,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 25);

  // Fee / penalty / FX / rush keyword scan
  const feeRegex = /(late fee|penalty|overdue|interest|overdraft|nsf|rush|overnight|expedite|fx fee|foreign|surcharge|duplicate|finance charge)/i;
  const feeOrPenaltyRows = expenses
    .filter((e) => feeRegex.test(`${e.vendor} ${e.description} ${e.category}`))
    .slice(0, 20)
    .map((e) => ({
      date: e.date,
      vendor: e.vendor,
      description: e.description,
      amount: e.amount,
    }));

  // High outliers (> 3x median)
  const sortedAmounts = expenses.map((e) => e.amount).sort((a, b) => a - b);
  const median = sortedAmounts[Math.floor(sortedAmounts.length / 2)] || 100;
  const highOutliers = expenses
    .filter((e) => e.amount >= Math.max(median * 3, 500))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20)
    .map((e) => ({
      date: e.date,
      vendor: e.vendor,
      description: e.description,
      amount: e.amount,
    }));

  return {
    fileName,
    businessName: businessName.trim() || fileName.replace(/\.(csv|xlsx|xls)$/i, ''),
    currency: 'USD',
    dateRange,
    spanMonths,
    transactionCount: expenses.length,
    totalSpend,
    topVendors,
    suspectedDuplicates: Array.from(dupBuckets.values()).slice(0, 20),
    suspectedRecurring,
    feeOrPenaltyRows,
    highOutliers,
    sampleRows: expenses.slice(0, 220),
  };
}

export interface SampleDataset {
  id: string;
  label: string;
  businessName: string;
  fileName: string;
  subtitle: string;
  csvContent: string;
}

export const SAMPLE_DATASETS: SampleDataset[] = [
  {
    id: 'northwind_cafe',
    label: 'Northwind Roasters & Cafe',
    businessName: 'Northwind Roasters & Cafe',
    fileName: 'northwind_roasters_q3_expenses.csv',
    subtitle: 'Hospitality & Retail · 3 months · 54 rows',
    csvContent: `Date,Vendor,Description,Category,Amount
2026-07-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,489.00
2026-07-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,489.00
2026-07-02,Square POS Pro,Legacy Register Plan Auto-Renewal,Software,299.00
2026-07-03,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $4.85),Inventory,1420.00
2026-07-05,FedEx Priority Overnight,Emergency Cup Lids Rush Shipment,Shipping,318.50
2026-07-06,Mailchimp Standard,Marketing Email Plan (15k Contacts),Marketing,195.00
2026-07-06,Klaviyo Email SMS,Active Loyalty Email Plan,Marketing,225.00
2026-07-08,Pacific Gas & Electric,Commercial Utility Bill - Late Payment Penalty,Utilities,148.00
2026-07-10,GreenBean Wholesale,Single Origin Coffee Lot 120lb,Inventory,1680.00
2026-07-12,Shopify Plus Apps,Unused Review Widget & Upsell Apps,Software,164.00
2026-07-15,Gusto Payroll,Bi-weekly Payroll Processing Fee,Operations,132.00
2026-07-18,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $5.15),Inventory,1510.00
2026-07-20,Uber Eats Merchant Ad,Auto-Boost Sponsored Listing Fee,Marketing,410.00
2026-07-22,FedEx Priority Overnight,Rush Paper Sleeves Reorder,Shipping,294.00
2026-07-25,Sysco Foodservice,Pastry Packaging Small Order Surcharge,Supplies,645.00
2026-07-28,Comcast Business,Legacy Backup DSL Line (Old Suite),Utilities,189.00
2026-07-30,Chase Commercial Card,Late Payment Finance Charge,Banking Fees,165.40
2026-08-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,489.00
2026-08-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,489.00
2026-08-02,Square POS Pro,Legacy Register Plan Auto-Renewal,Software,299.00
2026-08-04,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $5.35),Inventory,1575.00
2026-08-06,Mailchimp Standard,Marketing Email Plan (15k Contacts),Marketing,195.00
2026-08-06,Klaviyo Email SMS,Active Loyalty Email Plan,Marketing,225.00
2026-08-09,FedEx Priority Overnight,Emergency Espresso Parts Overnight,Shipping,342.00
2026-08-11,GreenBean Wholesale,Single Origin Coffee Lot 120lb,Inventory,1710.00
2026-08-12,Shopify Plus Apps,Unused Review Widget & Upsell Apps,Software,164.00
2026-08-15,Gusto Payroll,Bi-weekly Payroll Processing Fee,Operations,132.00
2026-08-17,Pacific Gas & Electric,Commercial Utility Bill - Past Due Late Fee,Utilities,152.00
2026-08-19,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $5.50),Inventory,1620.00
2026-08-21,Sysco Foodservice,Small Order Delivery Fee & Napkins,Supplies,612.00
2026-08-23,Uber Eats Merchant Ad,Auto-Boost Sponsored Listing Fee,Marketing,435.00
2026-08-26,FedEx Priority Overnight,Rush Syrup Restock Overnight,Shipping,287.00
2026-08-28,Comcast Business,Legacy Backup DSL Line (Old Suite),Utilities,189.00
2026-08-29,Harbor Linen Supply,Invoice #4409 Apron & Towel Service,Operations,385.00
2026-08-30,Harbor Linen Supply,Invoice #4409 Apron & Towel Service,Operations,385.00
2026-09-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,519.00
2026-09-01,Toast POS Systems,Monthly POS Terminal & Software Bundle,Software,519.00
2026-09-02,Square POS Pro,Legacy Register Plan Auto-Renewal,Software,299.00
2026-09-05,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $5.75),Inventory,1715.00
2026-09-06,Mailchimp Standard,Marketing Email Plan (15k Contacts),Marketing,215.00
2026-09-06,Klaviyo Email SMS,Active Loyalty Email Plan,Marketing,225.00
2026-09-08,FedEx Priority Overnight,Emergency Cups & Straws Overnight,Shipping,364.00
2026-09-10,GreenBean Wholesale,Single Origin Coffee Lot 120lb,Inventory,1695.00
2026-09-12,Shopify Plus Apps,Unused Review Widget & Upsell Apps,Software,164.00
2026-09-15,Gusto Payroll,Bi-weekly Payroll Processing Fee,Operations,132.00
2026-09-17,Chase Commercial Card,Late Payment Interest & Penalty,Banking Fees,192.80
2026-09-19,Pacific Dairy Distributors,Whole & Oat Milk Weekly Delivery (Unit $5.90),Inventory,1765.00
2026-09-21,Sysco Foodservice,Small Order Delivery Fee & Packaging,Supplies,678.00
2026-09-22,Uber Eats Merchant Ad,Auto-Boost Sponsored Listing Fee,Marketing,460.00
2026-09-24,FedEx Priority Overnight,Emergency Filter Packs Rush,Shipping,279.00
2026-09-26,Four Seasons Resort Napa,Weekend Dining & Spa Charge (Unclassified),Travel & Meals,1840.00
2026-09-28,Comcast Business,Legacy Backup DSL Line (Old Suite),Utilities,189.00
2026-09-29,Merchant Processing Fee,Card Terminal Non-Qualified Rate Surcharge (3.9%),Banking Fees,940.00
2026-09-30,Merchant Processing Fee,Monthly PCI Non-Compliance Fee,Banking Fees,125.00`,
  },
  {
    id: 'harborline_agency',
    label: 'Harborline Design Studio',
    businessName: 'Harborline Design Studio',
    fileName: 'harborline_studio_h2_ledger.csv',
    subtitle: '12-Person Agency · 3 months · 52 rows',
    csvContent: `Date,Vendor,Description,Category,Amount
2026-07-01,Figma Organization,18 Editor Seats Monthly (6 Unassigned),Software,810.00
2026-07-01,Adobe Creative Cloud,14 All-Apps Licenses Monthly,Software,1260.00
2026-07-02,Asana Business,Team Project Management (15 seats),Software,457.50
2026-07-02,Monday.com Pro,Overlapping PM Board Seats (12 seats),Software,384.00
2026-07-03,Jira Software,Engineering & Sprint Tracking,Software,215.00
2026-07-05,AWS Cloud Services,Staging GPU & Idle Dev Instances,Infrastructure,1940.00
2026-07-06,Slack Pro,16 Active + 4 Departed Staff Seats,Software,245.00
2026-07-08,Zoom Workplace,12 Pro Licenses + Unused Webinar Add-on,Software,368.00
2026-07-10,WeWork Conference,On-Demand Meeting Room Credits,Office,620.00
2026-07-12,Shutterstock Team,Auto-Renew Stock Asset Subscription,Creative Assets,299.00
2026-07-12,Getty Images,Ad-hoc Stock License Invoice #8821,Creative Assets,450.00
2026-07-14,Wise International Wire,EU Contractor Wire + 3.4% Bank FX Spread,Contractors,412.00
2026-07-15,HubSpot Marketing Hub,Enterprise Tier (Under 15% Feature Usage),Marketing,890.00
2026-07-18,Loom Business,14 Creator Licenses,Software,210.00
2026-07-20,DocuSign Business Pro,Invoice #DS-902 Annual Envelope Overage,Software,340.00
2026-07-21,DocuSign Business Pro,Invoice #DS-902 Annual Envelope Overage,Software,340.00
2026-07-24,Amex Business Platinum,Past Due Late Fee & Interest Penalty,Banking Fees,245.00
2026-07-27,Uber Business,Saturday Night Personal Trip Reimbursements,Travel,312.00
2026-08-01,Figma Organization,18 Editor Seats Monthly (6 Unassigned),Software,810.00
2026-08-01,Adobe Creative Cloud,14 All-Apps Licenses Monthly,Software,1260.00
2026-08-02,Asana Business,Team Project Management (15 seats),Software,457.50
2026-08-02,Monday.com Pro,Overlapping PM Board Seats (12 seats),Software,384.00
2026-08-03,Jira Software,Engineering & Sprint Tracking,Software,215.00
2026-08-05,AWS Cloud Services,Staging GPU & Idle Dev Instances,Infrastructure,2180.00
2026-08-06,Slack Pro,16 Active + 4 Departed Staff Seats,Software,245.00
2026-08-08,Zoom Workplace,12 Pro Licenses + Unused Webinar Add-on,Software,368.00
2026-08-11,Shutterstock Team,Auto-Renew Stock Asset Subscription,Creative Assets,299.00
2026-08-14,Wise International Wire,EU Contractor Wire + 3.4% Bank FX Spread,Contractors,438.00
2026-08-15,HubSpot Marketing Hub,Enterprise Tier (Under 15% Feature Usage),Marketing,890.00
2026-08-17,Vercel Pro,Bandwidth Overage Unoptimized Media Assets,Infrastructure,540.00
2026-08-18,Loom Business,14 Creator Licenses,Software,210.00
2026-08-22,Bluebird Print Co,Rush Same-Day Pitch Deck Printing,Operations,785.00
2026-08-22,Bluebird Print Co,Rush Same-Day Pitch Deck Printing,Operations,785.00
2026-08-25,Amex Business Platinum,Past Due Late Fee,Banking Fees,189.00
2026-08-29,Uber Business,Weekend Dining & Rides Outside Project Scope,Travel,365.00
2026-09-01,Figma Organization,18 Editor Seats Monthly (6 Unassigned),Software,846.00
2026-09-01,Adobe Creative Cloud,14 All-Apps Licenses Monthly,Software,1330.00
2026-09-02,Asana Business,Team Project Management (15 seats),Software,457.50
2026-09-02,Monday.com Pro,Overlapping PM Board Seats (12 seats),Software,384.00
2026-09-03,Jira Software,Engineering & Sprint Tracking,Software,215.00
2026-09-05,AWS Cloud Services,Staging GPU & Idle Dev Instances,Infrastructure,2390.00
2026-09-06,Slack Pro,16 Active + 4 Departed Staff Seats,Software,245.00
2026-09-08,Zoom Workplace,12 Pro Licenses + Unused Webinar Add-on,Software,368.00
2026-09-11,Shutterstock Team,Auto-Renew Stock Asset Subscription,Creative Assets,299.00
2026-09-14,Wise International Wire,EU Contractor Wire + 3.4% Bank FX Spread,Contractors,465.00
2026-09-15,HubSpot Marketing Hub,Enterprise Tier (Under 15% Feature Usage),Marketing,940.00
2026-09-17,Vercel Pro,Bandwidth Overage Unoptimized Media Assets,Infrastructure,610.00
2026-09-18,Loom Business,14 Creator Licenses,Software,210.00
2026-09-21,Equinox Executive Club,Unclassified Health Club Membership,Office,420.00
2026-09-25,Amex Business Platinum,Late Payment Fee & Finance Charge,Banking Fees,268.00
2026-09-28,FedEx SameDay Courier,Emergency USB & Swatch Delivery,Operations,295.00
2026-09-30,Stripe Billing Fee,Manual Invoice Processing Surcharge,Banking Fees,520.00`,
  },
];

export function parseCsvStringToSheet(dataset: SampleDataset): ParsedSheetResult {
  const wb = XLSX.read(dataset.csvContent, { type: 'string' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const headers = Object.keys(jsonRows[0] || {});
  const rawRows = jsonRows.map((r) => {
    const out: Record<string, string> = {};
    for (const h of headers) out[h] = String(r[h] ?? '').trim();
    return out;
  });
  return {
    fileName: dataset.fileName,
    headers,
    rawRows,
    detectedMapping: detectColumns(headers),
  };
}

export function downloadSampleCsvTemplate() {
  const sample = SAMPLE_DATASETS[0];
  const blob = new Blob([sample.csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'billleak_sample_expenses.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
