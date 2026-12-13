import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Search,
  Share2,
  Unlock,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildShareSummaryText,
  exportUnlockedReportCsv,
  exportUnlockedReportPdf,
  formatMoney,
} from '../lib/reportExporter';
import type { AuditReportData, LeakCategory, LeakFinding, UserWallet } from '../types';
import { LEAK_CATEGORY_LABELS } from '../types';

interface ReportWorkspaceProps {
  report: AuditReportData;
  wallet: UserWallet | null;
  isSignedIn: boolean;
  isUnlocking: boolean;
  unlockError: string | null;
  onBack: () => void;
  onUnlockReport: () => Promise<void>;
  onOpenBuyCredits: () => void;
  onSignIn: () => Promise<void>;
}

const FREE_PREVIEW_COUNT = 2;

type FilterGroup = 'all' | 'duplicates_fees' | 'subscriptions' | 'unusual' | 'pricing_ops';

const FILTER_GROUPS: Array<{ id: FilterGroup; label: string; categories: LeakCategory[] }> = [
  { id: 'all', label: 'All Leaks', categories: [] },
  {
    id: 'duplicates_fees',
    label: 'Duplicates & Fees',
    categories: ['duplicate_transactions', 'missed_payments'],
  },
  {
    id: 'subscriptions',
    label: 'Subscriptions',
    categories: ['recurring_subscriptions'],
  },
  {
    id: 'unusual',
    label: 'Unusual Spend',
    categories: ['unusual_expenses'],
  },
  {
    id: 'pricing_ops',
    label: 'Pricing & Ops',
    categories: ['pricing_mistakes', 'operational_inefficiencies'],
  },
];

const SEVERITY_LABEL: Record<string, { text: string; colorClass: string }> = {
  critical: { text: 'Critical severity', colorClass: 'text-[#DC2626]' },
  high: { text: 'High severity', colorClass: 'text-[#B45309]' },
  medium: { text: 'Medium severity', colorClass: 'text-slate-600' },
};

export const ReportWorkspace: React.FC<ReportWorkspaceProps> = ({
  report,
  wallet,
  isSignedIn,
  isUnlocking,
  unlockError,
  onBack,
  onUnlockReport,
  onOpenBuyCredits,
  onSignIn,
}) => {
  const [filterGroup, setFilterGroup] = useState<FilterGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFindingIds, setExpandedFindingIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (report.findings[0]) initial[report.findings[0].id] = true;
    return initial;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const isUnlocked = report.status === 'unlocked';
  const creditsAvailable = wallet?.credits ?? 0;

  const lockedFindings = useMemo(
    () => (isUnlocked ? [] : report.findings.slice(FREE_PREVIEW_COUNT)),
    [isUnlocked, report.findings]
  );

  const lockedSavingsTotal = useMemo(
    () => lockedFindings.reduce((sum, f) => sum + f.annualImpact, 0),
    [lockedFindings]
  );

  const wastePercentOfSpend = useMemo(() => {
    if (report.totalSpend <= 0) return 0;
    return Math.min(99, Math.round((report.estimatedMonthlyWaste / (report.totalSpend / 3)) * 100));
  }, [report.estimatedMonthlyWaste, report.totalSpend]);

  const filteredFindings = useMemo(() => {
    const activeGroup = FILTER_GROUPS.find((g) => g.id === filterGroup);
    const q = searchQuery.trim().toLowerCase();
    return report.findings
      .map((finding, originalIndex) => ({ finding, originalIndex }))
      .filter(({ finding }) => {
        if (activeGroup && activeGroup.categories.length > 0) {
          if (!activeGroup.categories.includes(finding.category)) return false;
        }
        if (q) {
          const hay = `${finding.title} ${finding.summary} ${finding.evidence} ${finding.affectedTransactions
            .map((t) => t.vendor)
            .join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });
  }, [report.findings, filterGroup, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedFindingIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyScript = async (finding: LeakFinding) => {
    try {
      await navigator.clipboard.writeText(finding.vendorScript);
      setCopiedId(finding.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleCopyShareSummary = async () => {
    try {
      await navigator.clipboard.writeText(buildShareSummaryText(report));
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handlePrimaryUnlockClick = () => {
    if (!isSignedIn) {
      void onSignIn();
      return;
    }
    if (creditsAvailable < 1) {
      onOpenBuyCredits();
      return;
    }
    void onUnlockReport();
  };

  const unlockButtonLabel = !isSignedIn
    ? 'Sign In to Unlock Full Report'
    : creditsAvailable >= 1
      ? isUnlocking
        ? 'Unlocking Report...'
        : 'Unlock Full Report (1 Credit)'
      : 'Buy Credits to Unlock (From $5)';

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 md:py-10">
      {/* Workspace Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            New Upload
          </button>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="text-sm font-medium text-[#0B1220] truncate">
            {report.businessName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-xs text-slate-600 flex items-center gap-2 whitespace-nowrap">
            <span>
              {isUnlocked ? 'Unlocked Report' : `Free Preview (${Math.min(FREE_PREVIEW_COUNT, report.findings.length)} of ${report.findings.length} leaks visible)`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-[#0B1220]">
              {isSignedIn ? `${creditsAvailable} ${creditsAvailable === 1 ? 'credit' : 'credits'} available` : 'Not signed in'}
            </span>
          </div>

          {isUnlocked ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportUnlockedReportCsv(report)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B1220] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => exportUnlockedReportPdf(report)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF Report
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isUnlocking}
              onClick={handlePrimaryUnlockClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Unlock className="w-3.5 h-3.5" />
              {unlockButtonLabel}
            </button>
          )}
        </div>
      </div>

      {unlockError && (
        <div role="alert" className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {unlockError}
        </div>
      )}

      {/* Viral Headline Waste Reveal Surface */}
      <section className="mt-8 bg-white border border-slate-200 rounded-xl p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{report.fileName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{report.dateRange}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{report.transactionCount.toLocaleString()} transactions</span>
            </div>
            <h1 className="mt-3 font-display text-3xl md:text-4xl font-bold tracking-tight text-[#0B1220]">
              You are losing an estimated{' '}
              <span className="font-mono tabular-nums text-[#DC2626]">
                {formatMoney(report.estimatedAnnualWaste, report.currency)}
              </span>{' '}
              per year.
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
              {report.executiveSummary}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShareSummary()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {shareCopied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Share2 className="w-3.5 h-3.5" />}
              {shareCopied ? 'Summary Copied' : 'Copy Waste Summary'}
            </button>
          </div>
        </div>

        {/* 4-Column Hairline KPI Strip */}
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Annual Recoverable Waste</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#DC2626]">
              {formatMoney(report.estimatedAnnualWaste, report.currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Estimated across 12 months</p>
          </div>
          <div className="lg:border-l lg:border-slate-200 lg:pl-6">
            <p className="text-xs font-medium text-slate-500">Monthly Cash Leak</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0B1220]">
              {formatMoney(report.estimatedMonthlyWaste, report.currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {wastePercentOfSpend > 0 ? `~${wastePercentOfSpend}% of avg monthly spend` : 'Recurring & anomaly drag'}
            </p>
          </div>
          <div className="lg:border-l lg:border-slate-200 lg:pl-6">
            <p className="text-xs font-medium text-slate-500">Total Ledger Audited</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0B1220]">
              {formatMoney(report.totalSpend, report.currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {report.transactionCount.toLocaleString()} expense rows
            </p>
          </div>
          <div className="lg:border-l lg:border-slate-200 lg:pl-6">
            <p className="text-xs font-medium text-slate-500">Distinct Leaks Found</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#059669]">
              {report.findings.length} issues
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isUnlocked
                ? 'All findings & exports unlocked'
                : `${Math.min(FREE_PREVIEW_COUNT, report.findings.length)} free preview · ${lockedFindings.length} locked`}
            </p>
          </div>
        </div>
      </section>

      {/* Category Breakdown Chart + Table */}
      <section className="mt-8 bg-white border border-slate-200 rounded-xl p-6 md:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-[#0B1220]">
            Where Your Money Is Leaking
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Annualized impact by category ({report.currency})
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.categoryBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatMoney(Number(v), report.currency)}
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={158}
                  tick={{ fill: '#0B1220', fontSize: 12, fontFamily: 'Plus Jakarta Sans' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatMoney(Number(value), report.currency), 'Annual Waste']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Bar dataKey="annualWaste" radius={[0, 4, 4, 0]} barSize={22}>
                  {report.categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.category} fill={idx === 0 ? '#DC2626' : idx === 1 ? '#0B1220' : '#475569'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-5 divide-y divide-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-8">
            {report.categoryBreakdown.map((cat) => (
              <div key={cat.category} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0B1220] truncate">{cat.label}</p>
                  <p className="text-xs text-slate-500">
                    {cat.findingCount} {cat.findingCount === 1 ? 'finding' : 'findings'}
                  </p>
                </div>
                <p className="font-mono tabular-nums text-sm font-semibold text-[#DC2626] whitespace-nowrap">
                  {formatMoney(cat.annualWaste, report.currency)}/yr
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Findings Section with Search & Segmented Category Filter */}
      <section className="mt-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1220]">
              Forensic Findings & Savings Action Plan
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {isUnlocked
                ? 'Complete audit unlocked. Expand any item to inspect flagged transactions and copy vendor scripts.'
                : `Previewing ${Math.min(FREE_PREVIEW_COUNT, report.findings.length)} top leaks free. Unlock the full report to reveal all ${report.findings.length} findings and download PDF/CSV exports.`}
            </p>
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter vendor or finding..."
              className="w-full pl-9 pr-3 py-2 text-sm text-[#0B1220] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1220]"
            />
          </div>
        </div>

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit mb-6">
          {FILTER_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setFilterGroup(g.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterGroup === g.id
                  ? 'bg-white text-[#0B1220] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1220]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Findings List */}
        {filteredFindings.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-[#0B1220]">No findings match this filter.</p>
            <button
              type="button"
              onClick={() => {
                setFilterGroup('all');
                setSearchQuery('');
              }}
              className="mt-3 px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFindings.map(({ finding, originalIndex }) => {
              const isLockedItem = !isUnlocked && originalIndex >= FREE_PREVIEW_COUNT;
              const isExpanded = !!expandedFindingIds[finding.id];
              const sev = SEVERITY_LABEL[finding.severity] || SEVERITY_LABEL.medium;

              if (isLockedItem) {
                return (
                  <div
                    key={finding.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 relative overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Locked Insight #{originalIndex + 1}</span>
                          <span aria-hidden="true">·</span>
                          <span>{LEAK_CATEGORY_LABELS[finding.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${sev.colorClass}`}>{sev.text}</span>
                        </div>
                        <p className="mt-2 font-display text-base font-semibold text-slate-900 select-none blur-[5px]">
                          {finding.title}
                        </p>
                        <p className="mt-1 text-sm text-slate-500 select-none blur-[5px]">
                          {finding.summary}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-lg font-semibold text-[#DC2626]">
                          {formatMoney(finding.annualImpact, report.currency)}/yr
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatMoney(finding.monthlyImpact, report.currency)}/mo recoverable
                        </p>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <article
                  key={finding.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums text-slate-400">
                          {String(originalIndex + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${sev.colorClass}`}>{sev.text}</span>
                        <span aria-hidden="true">·</span>
                        <span>{LEAK_CATEGORY_LABELS[finding.category]}</span>
                        {!isUnlocked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#059669]">Free Preview</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-2 font-display text-lg font-semibold text-[#0B1220]">
                        {finding.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        {finding.summary}
                      </p>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <p className="font-mono tabular-nums text-xl font-semibold text-[#DC2626]">
                        {formatMoney(finding.annualImpact, report.currency)}/yr
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {formatMoney(finding.monthlyImpact, report.currency)}/mo impact
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleExpand(finding.id)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0B1220] hover:underline cursor-pointer"
                      >
                        {isExpanded ? 'Hide Evidence & Script' : 'Inspect Evidence & Script'}
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-5 pt-5 border-t border-slate-200 space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <p className="text-xs font-semibold text-[#0B1220]">Forensic Evidence</p>
                          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{finding.evidence}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[#0B1220]">Recommended Action Plan</p>
                          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{finding.actionPlan}</p>
                        </div>
                      </div>

                      {finding.affectedTransactions.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#0B1220] mb-2">Flagged Transactions</p>
                          <div className="overflow-x-auto border border-slate-200 rounded-lg">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-medium text-slate-500">
                                  <th className="py-2.5 px-3">Date</th>
                                  <th className="py-2.5 px-3">Vendor</th>
                                  <th className="py-2.5 px-3">Note</th>
                                  <th className="py-2.5 px-3 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs">
                                {finding.affectedTransactions.map((tx, idx) => (
                                  <tr key={`${finding.id}_tx_${idx}`} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                      {tx.date}
                                    </td>
                                    <td className="py-2.5 px-3 font-medium text-[#0B1220]">{tx.vendor}</td>
                                    <td className="py-2.5 px-3 text-slate-600">{tx.note}</td>
                                    <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-[#0B1220] text-right whitespace-nowrap">
                                      {formatMoney(tx.amount, report.currency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-semibold text-[#0B1220]">
                            Ready-to-Send Vendor / Dispute Script
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleCopyScript(finding)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#0B1220] cursor-pointer whitespace-nowrap"
                          >
                            {copiedId === finding.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#059669]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Script
                              </>
                            )}
                          </button>
                        </div>
                        <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {finding.vendorScript}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Paywall Conversion Banner when still in Preview Mode */}
        {!isUnlocked && lockedFindings.length > 0 && (
          <div className="mt-8 bg-[#0B1220] text-white rounded-xl p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-slate-300">
                Complete Savings Report Locked · {lockedFindings.length} remaining leaks
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white">
                Reveal{' '}
                <span className="font-mono tabular-nums text-emerald-400">
                  {formatMoney(lockedSavingsTotal, report.currency)}/yr
                </span>{' '}
                in additional hidden leaks & unlock downloadable PDF + CSV reports.
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Spend 1 credit (starting at $5 for Starter, or $1.48/report on Agency) to unblur every transaction table, copy all vendor dispute scripts, and export your executive PDF savings report.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <button
                type="button"
                disabled={isUnlocking}
                onClick={handlePrimaryUnlockClick}
                className="px-5 py-3 text-sm font-semibold text-[#0B1220] bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {unlockButtonLabel}
              </button>
              {isSignedIn && creditsAvailable >= 1 && (
                <button
                  type="button"
                  onClick={onOpenBuyCredits}
                  className="px-5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Need more credits? View packs →
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
