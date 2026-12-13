import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple in-memory rate guard per IP to prevent abusive unlimited AI scans
const ipScanWindow = new Map<string, { count: number; resetAt: number }>();
const MAX_SCANS_PER_HOUR = 20;

function checkScanRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const existing = ipScanWindow.get(ip);
  if (!existing || now > existing.resetAt) {
    ipScanWindow.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return { allowed: true };
  }
  if (existing.count >= MAX_SCANS_PER_HOUR) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((existing.resetAt - now) / 1000),
    };
  }
  existing.count += 1;
  return { allowed: true };
}

const VALID_CATEGORIES = new Set([
  'duplicate_transactions',
  'recurring_subscriptions',
  'unusual_expenses',
  'pricing_mistakes',
  'missed_payments',
  'operational_inefficiencies',
]);

const CATEGORY_LABELS: Record<string, string> = {
  duplicate_transactions: 'Duplicate Transactions',
  recurring_subscriptions: 'Recurring Subscriptions',
  unusual_expenses: 'Unusual Expenses',
  pricing_mistakes: 'Pricing Mistakes',
  missed_payments: 'Missed Payments & Fees',
  operational_inefficiencies: 'Operational Inefficiencies',
};

const VALID_SEVERITIES = new Set(['critical', 'high', 'medium']);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'billleak-api' });
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      const rate = checkScanRateLimit(clientIp);
      if (!rate.allowed) {
        return res.status(429).json({
          error: `Hourly preview scan limit reached. Try again in ${Math.ceil((rate.retryAfterSec || 60) / 60)} minutes.`,
        });
      }

      const preScan = req.body?.preScan;
      if (!preScan || typeof preScan !== 'object' || !Array.isArray(preScan.sampleRows)) {
        return res.status(400).json({
          error: 'Invalid expense ledger payload. Please upload a valid CSV or Excel file.',
        });
      }

      if (preScan.sampleRows.length === 0) {
        return res.status(400).json({
          error: 'No valid expense transactions were found in the uploaded file.',
        });
      }

      const ai = getGeminiClient();

      // Prepare compact forensic digest for Gemini
      const compactPayload = {
        businessName: String(preScan.businessName || 'Small Business').slice(0, 120),
        fileName: String(preScan.fileName || 'expenses.csv').slice(0, 160),
        currency: String(preScan.currency || 'USD').slice(0, 10),
        dateRange: String(preScan.dateRange || 'Recent Period').slice(0, 80),
        spanMonths: Math.max(1, Math.min(24, Number(preScan.spanMonths) || 3)),
        transactionCount: Math.max(1, Number(preScan.transactionCount) || preScan.sampleRows.length),
        totalSpend: Number(preScan.totalSpend) || 0,
        topVendors: Array.isArray(preScan.topVendors) ? preScan.topVendors.slice(0, 20) : [],
        suspectedDuplicates: Array.isArray(preScan.suspectedDuplicates)
          ? preScan.suspectedDuplicates.slice(0, 20)
          : [],
        suspectedRecurring: Array.isArray(preScan.suspectedRecurring)
          ? preScan.suspectedRecurring.slice(0, 25)
          : [],
        feeOrPenaltyRows: Array.isArray(preScan.feeOrPenaltyRows)
          ? preScan.feeOrPenaltyRows.slice(0, 20)
          : [],
        highOutliers: Array.isArray(preScan.highOutliers) ? preScan.highOutliers.slice(0, 20) : [],
        transactions: preScan.sampleRows.slice(0, 220).map((r: Record<string, unknown>) => ({
          date: String(r.date ?? '').slice(0, 24),
          vendor: String(r.vendor ?? '').slice(0, 80),
          description: String(r.description ?? '').slice(0, 120),
          amount: Number(r.amount) || 0,
          category: String(r.category ?? '').slice(0, 50),
        })),
      };

      const systemInstruction = `You are BillLeak's senior forensic small-business cost auditor.
Analyze the provided real uploaded business expense ledger and uncover concrete, verifiable ways this business is losing money.
Examine ALL of these angles based strictly on evidence in the ledger:
1. duplicate_transactions — exact or near-duplicate billings, double-charged invoices, same-day repeat POS/card charges.
2. recurring_subscriptions — overlapping SaaS tools (e.g., two project managers or design suites), zombie seats, unnoticed monthly price creep, annual auto-renewals.
3. unusual_expenses — off-pattern spending spikes, personal/weekend anomalies, unapproved rush charges, outlier vendor bills.
4. pricing_mistakes — creeping unit prices, poor payment processing rates, FX markup fees, unbundled frequent small orders that miss volume discounts.
5. missed_payments — late fees, overdraft charges, interest penalties, past-due vendor surcharges.
6. operational_inefficiencies — express/overnight courier overuse, fragmented supplier spend, manual rework fees, inefficient utility/hosting tier usage.

Strict rules:
- Base EVERY finding on actual vendors, dates, and dollar figures present in the uploaded ledger. Never invent fake vendor names that are not in the data.
- Return 6 to 9 distinct, non-overlapping findings sorted from highest annualImpact to lowest.
- Ensure monthlyImpact and annualImpact are realistic, conservative, and mathematically grounded (annualImpact should approximate 12 * monthlyImpact for recurring leaks, or realistic annualized recurrence for periodic/one-off leaks; total estimatedAnnualWaste must NOT exceed 45% of annualized spend).
- Provide a concrete, ready-to-send vendorScript (short email/dispute message) for each finding.
- Keep prose crisp, plain-English, CFO-grade, and completely free of fluff or hype.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Audit the following uploaded business expense ledger and return structured forensic findings:\n\n${JSON.stringify(compactPayload)}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description: '2-3 sentence CFO-grade forensic summary stating the biggest leak drivers found.',
              },
              findings: {
                type: Type.ARRAY,
                description: '6 to 9 specific, verifiable expense leak findings ordered by highest annualImpact.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Short concrete finding title (max 80 chars).' },
                    category: {
                      type: Type.STRING,
                      description:
                        'One of: duplicate_transactions, recurring_subscriptions, unusual_expenses, pricing_mistakes, missed_payments, operational_inefficiencies',
                    },
                    severity: {
                      type: Type.STRING,
                      description: 'One of: critical, high, medium',
                    },
                    monthlyImpact: {
                      type: Type.NUMBER,
                      description: 'Estimated recoverable monthly waste in ledger currency.',
                    },
                    annualImpact: {
                      type: Type.NUMBER,
                      description: 'Estimated recoverable annualized waste in ledger currency.',
                    },
                    summary: {
                      type: Type.STRING,
                      description: 'Concise 2-sentence explanation of why this is wasting money.',
                    },
                    evidence: {
                      type: Type.STRING,
                      description: 'Specific quantitative proof citing exact vendors, counts, and amounts from the ledger.',
                    },
                    actionPlan: {
                      type: Type.STRING,
                      description: 'Step-by-step concrete remediation plan.',
                    },
                    vendorScript: {
                      type: Type.STRING,
                      description: 'Short, ready-to-send email or dispute message to send to the vendor or card issuer.',
                    },
                    affectedTransactions: {
                      type: Type.ARRAY,
                      description: '2 to 5 specific transactions from the ledger proving this finding.',
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          date: { type: Type.STRING },
                          vendor: { type: Type.STRING },
                          amount: { type: Type.NUMBER },
                          note: { type: Type.STRING },
                        },
                        required: ['date', 'vendor', 'amount', 'note'],
                      },
                    },
                  },
                  required: [
                    'title',
                    'category',
                    'severity',
                    'monthlyImpact',
                    'annualImpact',
                    'summary',
                    'evidence',
                    'actionPlan',
                    'vendorScript',
                    'affectedTransactions',
                  ],
                },
              },
            },
            required: ['executiveSummary', 'findings'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'The AI forensic engine returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(rawText) as {
        executiveSummary?: string;
        findings?: Array<Record<string, unknown>>;
      };

      const rawFindings = Array.isArray(parsed.findings) ? parsed.findings : [];
      if (rawFindings.length === 0) {
        return res.status(502).json({
          error: 'Could not extract structured findings from this ledger. Please verify your columns and try again.',
        });
      }

      const normalizedFindings = rawFindings.slice(0, 12).map((item, idx) => {
        const rawCat = String(item.category || 'operational_inefficiencies');
        const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'operational_inefficiencies';
        const rawSev = String(item.severity || 'medium').toLowerCase();
        const severity = VALID_SEVERITIES.has(rawSev) ? rawSev : 'medium';
        const annualImpact = Math.max(10, Math.round((Number(item.annualImpact) || 0) * 100) / 100);
        const monthlyImpact =
          Number(item.monthlyImpact) > 0
            ? Math.round(Number(item.monthlyImpact) * 100) / 100
            : Math.round((annualImpact / 12) * 100) / 100;

        const affectedTransactions = Array.isArray(item.affectedTransactions)
          ? item.affectedTransactions.slice(0, 6).map((tx: Record<string, unknown>) => ({
              date: String(tx.date || 'N/A').slice(0, 24),
              vendor: String(tx.vendor || 'Unknown').slice(0, 90),
              amount: Math.round((Number(tx.amount) || 0) * 100) / 100,
              note: String(tx.note || '').slice(0, 150),
            }))
          : [];

        return {
          id: `finding_${idx + 1}`,
          title: String(item.title || 'Unusual expense pattern').slice(0, 150),
          category,
          severity,
          monthlyImpact,
          annualImpact,
          summary: String(item.summary || '').slice(0, 580),
          evidence: String(item.evidence || '').slice(0, 580),
          actionPlan: String(item.actionPlan || '').slice(0, 580),
          vendorScript: String(item.vendorScript || '').slice(0, 780),
          affectedTransactions,
        };
      });

      normalizedFindings.sort((a, b) => b.annualImpact - a.annualImpact);

      const estimatedAnnualWaste = Math.round(
        normalizedFindings.reduce((acc, f) => acc + f.annualImpact, 0) * 100
      ) / 100;
      const estimatedMonthlyWaste = Math.round((estimatedAnnualWaste / 12) * 100) / 100;

      // Aggregate breakdown by category
      const breakdownMap = new Map<string, { annualWaste: number; findingCount: number }>();
      for (const f of normalizedFindings) {
        const current = breakdownMap.get(f.category) || { annualWaste: 0, findingCount: 0 };
        current.annualWaste = Math.round((current.annualWaste + f.annualImpact) * 100) / 100;
        current.findingCount += 1;
        breakdownMap.set(f.category, current);
      }

      const categoryBreakdown = Array.from(breakdownMap.entries())
        .map(([category, vals]) => ({
          category,
          label: CATEGORY_LABELS[category] || category,
          annualWaste: vals.annualWaste,
          findingCount: vals.findingCount,
        }))
        .sort((a, b) => b.annualWaste - a.annualWaste);

      return res.json({
        report: {
          fileName: compactPayload.fileName,
          businessName: compactPayload.businessName,
          currency: compactPayload.currency,
          dateRange: compactPayload.dateRange,
          transactionCount: compactPayload.transactionCount,
          totalSpend: Math.round(compactPayload.totalSpend * 100) / 100,
          estimatedAnnualWaste,
          estimatedMonthlyWaste,
          findingsCount: normalizedFindings.length,
          executiveSummary: String(parsed.executiveSummary || '').slice(0, 1900),
          categoryBreakdown,
          findings: normalizedFindings,
        },
      });
    } catch (err: unknown) {
      console.error('BillLeak /api/analyze error:', err);
      const message = err instanceof Error ? err.message : 'Unexpected server error during expense audit.';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        return res.status(403).json({
          error: 'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error: 'AI analysis quota temporarily reached. Please retry in a moment or verify your key tier in Settings > Secrets.',
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BillLeak server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BillLeak server:', err);
  process.exit(1);
});
