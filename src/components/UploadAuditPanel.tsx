import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Download,
  FileSpreadsheet,
  Loader2,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  buildLedgerPreScan,
  downloadSampleCsvTemplate,
  parseCsvStringToSheet,
  parseExpenseFile,
  SAMPLE_DATASETS,
  type ColumnMapping,
  type ParsedSheetResult,
  type SampleDataset,
} from '../lib/ledgerParser';
import type { LedgerPreScan } from '../types';

interface UploadAuditPanelProps {
  isAnalyzing: boolean;
  analysisStage: string;
  errorMessage: string | null;
  onRunAudit: (preScan: LedgerPreScan) => Promise<void>;
  onClearError: () => void;
}

export const UploadAuditPanel: React.FC<UploadAuditPanelProps> = ({
  isAnalyzing,
  analysisStage,
  errorMessage,
  onRunAudit,
  onClearError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedSheet, setParsedSheet] = useState<ParsedSheetResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [showColumnMapper, setShowColumnMapper] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setLocalError(null);
    onClearError();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['csv', 'xlsx', 'xls'].includes(ext)) {
      setLocalError('Unsupported file type. Please upload an Excel (.xlsx, .xls) or CSV (.csv) ledger.');
      return;
    }
    try {
      const parsed = await parseExpenseFile(file);
      setParsedSheet(parsed);
      setMapping(parsed.detectedMapping);
      const inferredName = file.name
        .replace(/\.(csv|xlsx|xls)$/i, '')
        .replace(/[_\-]+/g, ' ')
        .trim();
      setBusinessName(inferredName || 'Uploaded Business');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to read this spreadsheet.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleLoadSample = async (dataset: SampleDataset) => {
    setLocalError(null);
    onClearError();
    try {
      const parsed = parseCsvStringToSheet(dataset);
      setParsedSheet(parsed);
      setMapping(parsed.detectedMapping);
      setBusinessName(dataset.businessName);
      const preScan = buildLedgerPreScan(
        dataset.fileName,
        dataset.businessName,
        parsed.rawRows,
        parsed.detectedMapping
      );
      await onRunAudit(preScan);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
    }
  };

  const handleStartAnalysis = async () => {
    if (!parsedSheet || !mapping) return;
    setLocalError(null);
    onClearError();
    try {
      const preScan = buildLedgerPreScan(
        parsedSheet.fileName,
        businessName,
        parsedSheet.rawRows,
        mapping
      );
      await onRunAudit(preScan);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not prepare expense ledger for audit.');
    }
  };

  const activeError = localError || errorMessage;

  return (
    <div id="audit-tool" className="bg-white border border-slate-200 rounded-xl p-6 md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0B1220]">
            Upload Expense Ledger
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Drop an Excel (.xlsx, .xls) or CSV export from your bank, credit card, QuickBooks, or Xero.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadSampleCsvTemplate}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV Template
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isAnalyzing && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`mt-6 border border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1220] ${
          isDragging
            ? 'border-[#0B1220] bg-slate-50'
            : 'border-slate-300 bg-[#F8FAFC] hover:border-slate-400 hover:bg-slate-50/80'
        } ${isAnalyzing ? 'pointer-events-none opacity-75' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />

        {isAnalyzing ? (
          <div className="py-4 flex flex-col items-center">
            <Loader2 className="w-7 h-7 text-[#0B1220] animate-spin" />
            <p className="mt-3 text-sm font-semibold text-[#0B1220]">{analysisStage || 'Auditing business expenses...'}</p>
            <p className="mt-1 text-xs text-slate-500">
              Checking duplicates, recurring subscriptions, late penalties, pricing creep, and operational waste.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0B1220]">
              {parsedSheet ? <FileSpreadsheet className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0B1220]">
              {parsedSheet
                ? `${parsedSheet.fileName} (${parsedSheet.rawRows.length.toLocaleString()} rows ready)`
                : 'Drop your Excel or CSV file here, or click to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports .xlsx, .xls, and .csv · Free preview of top leaks before spending a credit
            </p>
          </div>
        )}
      </div>

      {/* Parsed Sheet Ready Bar + Optional Column Mapping */}
      {parsedSheet && mapping && !isAnalyzing && (
        <div className="mt-5 pt-5 border-t border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label htmlFor="business-name-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                Business or Client Name
              </label>
              <input
                id="business-name-input"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                maxLength={120}
                placeholder="e.g. Northwind Roasters"
                className="w-full px-3.5 py-2 text-sm text-[#0B1220] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1220]"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                onClick={() => setShowColumnMapper((v) => !v)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {showColumnMapper ? 'Hide Columns' : 'Verify Columns'}
              </button>
            </div>

            <div className="md:col-span-4">
              <button
                type="button"
                onClick={() => void handleStartAnalysis()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                Scan for Money Leaks
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showColumnMapper && (
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(
                [
                  { key: 'dateCol', label: 'Date Column' },
                  { key: 'vendorCol', label: 'Vendor Column' },
                  { key: 'descriptionCol', label: 'Description' },
                  { key: 'amountCol', label: 'Amount Column' },
                  { key: 'categoryCol', label: 'Category (Optional)' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
                  <select
                    value={mapping[key]}
                    onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs text-[#0B1220] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0B1220]"
                  >
                    {key === 'categoryCol' && <option value="">None</option>}
                    {parsedSheet.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Error State */}
      {activeError && (
        <div
          role="alert"
          className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{activeError}</span>
        </div>
      )}

      {/* Instant Sample Ledgers */}
      <div className="mt-6 pt-5 border-t border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <p className="text-xs font-medium text-slate-500">
            No spreadsheet handy? Run a live forensic audit on a realistic small-business ledger:
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_DATASETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleLoadSample(sample)}
              className="text-left p-3.5 bg-[#F8FAFC] hover:bg-slate-100/80 border border-slate-200 rounded-lg transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0B1220] truncate">{sample.label}</p>
                <p className="mt-0.5 text-xs text-slate-500 truncate">{sample.subtitle}</p>
              </div>
              <span className="text-xs font-medium text-[#0B1220] whitespace-nowrap shrink-0">
                Run Audit →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
