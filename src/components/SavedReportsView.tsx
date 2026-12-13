import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { exportUnlockedReportPdf, formatMoney } from '../lib/reportExporter';
import type { AuditReportData, CreditOrder, UserWallet } from '../types';

interface SavedReportsViewProps {
  isSignedIn: boolean;
  isLoadingData: boolean;
  wallet: UserWallet | null;
  reports: AuditReportData[];
  orders: CreditOrder[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenReport: (report: AuditReportData) => void;
  onDeleteReport: (reportId: string) => Promise<void>;
  onStartNewUpload: () => void;
  onOpenBuyCredits: () => void;
}

export const SavedReportsView: React.FC<SavedReportsViewProps> = ({
  isSignedIn,
  isLoadingData,
  wallet,
  reports,
  orders,
  onSignIn,
  onSignOut,
  onOpenReport,
  onDeleteReport,
  onStartNewUpload,
  onOpenBuyCredits,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'orders'>('reports');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'preview'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        return (
          r.businessName.toLowerCase().includes(q) ||
          r.fileName.toLowerCase().includes(q) ||
          r.dateRange.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, statusFilter, searchQuery]);

  if (!isSignedIn) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#0B1220]">
            Saved Reports & Credit Wallet
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in with your Google account to view past expense audits, re-download unlocked PDF savings reports, and manage your report credit balance.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
            <button
              type="button"
              onClick={onStartNewUpload}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-[#0B1220] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Run a Free Preview Audit
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10">
      {/* Header & Account Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">
            {wallet?.displayName || 'Account'} · {wallet?.email}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#0B1220]">
            Saved Audit Reports
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartNewUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Expense Audit
          </button>
          <button
            type="button"
            onClick={onOpenBuyCredits}
            className="px-4 py-2 text-sm font-medium text-[#0B1220] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Buy Credits
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 hover:text-[#0B1220] transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Wallet KPI Strip */}
      <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div>
          <p className="text-xs font-medium text-slate-500">Available Report Credits</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0B1220]">
            {wallet?.credits ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">1 credit unlocks 1 full downloadable report</p>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-6">
          <p className="text-xs font-medium text-slate-500">Reports Unlocked</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0B1220]">
            {wallet?.totalReportsUnlocked ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved permanently for PDF/CSV re-export</p>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-6">
          <p className="text-xs font-medium text-slate-500">Annual Waste Uncovered</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#059669]">
            {formatMoney(wallet?.totalSavingsDiscovered ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Cumulative savings across unlocked audits</p>
        </div>
      </div>

      {/* Segmented View Switcher + Filter Controls */}
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'reports' ? 'bg-white text-[#0B1220] shadow-xs' : 'text-slate-600 hover:text-[#0B1220]'
            }`}
          >
            Audit Reports ({reports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'orders' ? 'bg-white text-[#0B1220] shadow-xs' : 'text-slate-600 hover:text-[#0B1220]'
            }`}
          >
            Credit Receipts ({orders.length})
          </button>
        </div>

        {activeTab === 'reports' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'unlocked', 'preview'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    statusFilter === st ? 'bg-white text-[#0B1220] shadow-xs' : 'text-slate-600 hover:text-[#0B1220]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search business or file..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-[#0B1220] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1220]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Table Viewport */}
      <div className="mt-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoadingData ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((row) => (
              <div key={row} className="p-5 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 w-1/2">
                  <div className="h-4 bg-slate-200 rounded w-48" />
                  <div className="h-3 bg-slate-100 rounded w-72" />
                </div>
                <div className="h-5 bg-slate-200 rounded w-24" />
              </div>
            ))}
          </div>
        ) : activeTab === 'reports' ? (
          filteredReports.length === 0 ? (
            <div className="p-12 text-center">
              <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="mt-3 font-display text-lg font-semibold text-[#0B1220]">
                {reports.length === 0 ? 'No saved expense audits yet' : 'No matching reports'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {reports.length === 0
                  ? 'Upload an Excel or CSV ledger to uncover duplicate charges, unused subscriptions, and pricing leaks.'
                  : 'Try clearing your search query or switching the status filter.'}
              </p>
              <button
                type="button"
                onClick={
                  reports.length === 0
                    ? onStartNewUpload
                    : () => {
                        setSearchQuery('');
                        setStatusFilter('all');
                      }
                }
                className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {reports.length === 0 ? 'Upload First Expense Ledger' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Business / Ledger</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Rows</th>
                    <th className="py-3 px-4 text-right">Annual Waste</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredReports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#0B1220]">{rep.businessName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {rep.fileName} · {rep.dateRange}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
                        {rep.status === 'unlocked' ? (
                          <span className="text-[#059669]">Unlocked · Full Access</span>
                        ) : (
                          <span className="text-slate-600">Preview Only</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {rep.transactionCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#DC2626] whitespace-nowrap">
                        {formatMoney(rep.estimatedAnnualWaste, rep.currency)}/yr
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReport(rep)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0B1220] bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open
                          </button>
                          {rep.status === 'unlocked' && (
                            <button
                              type="button"
                              onClick={() => exportUnlockedReportPdf(rep)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0B1220] rounded-md hover:bg-slate-800 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              PDF
                            </button>
                          )}
                          {confirmDeleteId === rep.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteReport(rep.id);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#DC2626] rounded-md hover:bg-red-700 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rep.id)}
                              aria-label={`Delete report for ${rep.businessName}`}
                              className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <h2 className="font-display text-lg font-semibold text-[#0B1220]">No credit purchases yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Purchase a Starter ($5), Growth ($15), Business ($29), or Agency ($59) credit pack to unlock complete savings reports.
            </p>
            <button
              type="button"
              onClick={onOpenBuyCredits}
              className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              View Credit Packs
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-5">Receipt ID</th>
                  <th className="py-3 px-4">Credit Pack</th>
                  <th className="py-3 px-4">Company / Email</th>
                  <th className="py-3 px-4 text-right">Credits Added</th>
                  <th className="py-3 px-5 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-600">
                      {ord.id}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#0B1220]">{ord.planName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {ord.companyName} · {ord.billingEmail}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#059669]">
                      +{ord.creditsAdded}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-[#0B1220]">
                      ${ord.amountUsd}.00
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
