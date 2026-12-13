export type LeakCategory =
  | 'duplicate_transactions'
  | 'recurring_subscriptions'
  | 'unusual_expenses'
  | 'pricing_mistakes'
  | 'missed_payments'
  | 'operational_inefficiencies';

export type FindingSeverity = 'critical' | 'high' | 'medium';

export interface ExpenseRow {
  rowIndex: number;
  date: string;
  vendor: string;
  description: string;
  amount: number;
  category: string;
  paymentMethod?: string;
}

export interface AffectedTransaction {
  date: string;
  vendor: string;
  amount: number;
  note: string;
}

export interface LeakFinding {
  id: string;
  title: string;
  category: LeakCategory;
  severity: FindingSeverity;
  monthlyImpact: number;
  annualImpact: number;
  summary: string;
  evidence: string;
  actionPlan: string;
  vendorScript: string;
  affectedTransactions: AffectedTransaction[];
}

export interface CategoryBreakdownItem {
  category: LeakCategory;
  label: string;
  annualWaste: number;
  findingCount: number;
}

export interface AuditReportData {
  id: string;
  ownerId: string;
  fileName: string;
  businessName: string;
  currency: string;
  dateRange: string;
  transactionCount: number;
  totalSpend: number;
  estimatedAnnualWaste: number;
  estimatedMonthlyWaste: number;
  findingsCount: number;
  status: 'preview' | 'unlocked';
  executiveSummary: string;
  categoryBreakdown: CategoryBreakdownItem[];
  findings: LeakFinding[];
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
}

export type CreditPlanId = 'starter' | 'growth' | 'business' | 'agency';

export interface CreditPlan {
  id: CreditPlanId;
  name: string;
  audience: string;
  priceUsd: number;
  credits: number;
  pricePerReport: string;
  description: string;
  highlights: string[];
  recommended?: boolean;
}

export interface UserWallet {
  uid: string;
  email: string;
  displayName: string;
  credits: number;
  totalReportsUnlocked: number;
  totalSavingsDiscovered: number;
  lastOrderId: string;
  lastUnlockedReportId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CreditOrder {
  id: string;
  ownerId: string;
  planId: CreditPlanId;
  planName: string;
  creditsAdded: number;
  amountUsd: number;
  billingEmail: string;
  companyName: string;
  status: 'completed';
  createdAt?: unknown;
  createdAtIso?: string;
}

export interface LedgerPreScan {
  fileName: string;
  businessName: string;
  currency: string;
  dateRange: string;
  spanMonths: number;
  transactionCount: number;
  totalSpend: number;
  topVendors: Array<{ vendor: string; total: number; count: number }>;
  suspectedDuplicates: Array<{ date: string; vendor: string; amount: number; occurrences: number }>;
  suspectedRecurring: Array<{ vendor: string; avgAmount: number; count: number; total: number }>;
  feeOrPenaltyRows: Array<{ date: string; vendor: string; description: string; amount: number }>;
  highOutliers: Array<{ date: string; vendor: string; description: string; amount: number }>;
  sampleRows: ExpenseRow[];
}

export const LEAK_CATEGORY_LABELS: Record<LeakCategory, string> = {
  duplicate_transactions: 'Duplicate Transactions',
  recurring_subscriptions: 'Recurring Subscriptions',
  unusual_expenses: 'Unusual Expenses',
  pricing_mistakes: 'Pricing Mistakes',
  missed_payments: 'Missed Payments & Fees',
  operational_inefficiencies: 'Operational Inefficiencies',
};

export const CREDIT_PLANS: CreditPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For a single quarterly checkup',
    priceUsd: 5,
    credits: 1,
    pricePerReport: '$5.00 / report',
    description: 'Unlock one complete forensic savings report with full PDF & CSV export.',
    highlights: [
      '1 complete unlocked savings report',
      'Full list of flagged transactions & proofs',
      'Downloadable executive PDF & CSV pack',
      'Vendor dispute & cancellation scripts',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For monthly small-business reviews',
    priceUsd: 15,
    credits: 5,
    pricePerReport: '$3.00 / report',
    description: 'Audit your operating ledger every month and track waste reduction over time.',
    recommended: true,
    highlights: [
      '5 complete unlocked savings reports',
      'Credits never expire — use on any upload',
      'Full PDF, CSV & negotiation playbooks',
      'Saved cloud history across sessions',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For multi-location & finance leads',
    priceUsd: 29,
    credits: 15,
    pricePerReport: '$1.93 / report',
    description: 'Audit separate departments, cards, and vendor ledgers without subscription bloat.',
    highlights: [
      '15 complete unlocked savings reports',
      'Compare multiple cards & bank exports',
      'Complete line-item forensic evidence',
      'Priority AI forensic analysis queue',
    ],
  },
  {
    id: 'agency',
    name: 'Agency',
    audience: 'For bookkeepers & fractional CFOs',
    priceUsd: 59,
    credits: 40,
    pricePerReport: '$1.48 / report',
    description: 'Deliver instant client-ready waste audits during onboarding and quarterly reviews.',
    highlights: [
      '40 complete unlocked savings reports',
      'Client-ready executive PDF exports',
      'Multi-client saved report archive',
      'Lowest unit cost per forensic audit',
    ],
  },
];
