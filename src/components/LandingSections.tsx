import React, { useState } from 'react';
import { ArrowDown, FileSpreadsheet } from 'lucide-react';

const HERO_IMG_PATH = '/src/assets/images/hero_ledger_desk_1797125937492.jpg';
const RETAIL_CASE_IMG_PATH = '/src/assets/images/audit_retail_case_1797125938408.jpg';
const AGENCY_CASE_IMG_PATH = '/src/assets/images/audit_agency_case_1797125940959.jpg';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}

const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className={`bg-slate-100 flex flex-col items-center justify-center p-8 text-center ${className}`}>
        <FileSpreadsheet className="w-8 h-8 text-slate-400" />
        <p className="mt-2 text-xs font-medium text-slate-500">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface HeroSectionProps {
  onJumpToUpload: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onJumpToUpload }) => {
  return (
    <section id="top" className="pt-12 pb-10 md:pt-16 md:pb-12">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Business Expense Leak Auditor · Excel & CSV Supported · Credit-Based Reports
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-[#0B1220] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
              >
                Upload your business expenses and see how much money you are wasting.
              </h1>
              <p className="mt-5 text-base md:text-lg text-slate-600 leading-relaxed max-w-xl">
                BillLeak scans your raw spreadsheet exports to surface duplicate charges, forgotten recurring subscriptions, missed payment penalties, supplier pricing creep, and operational inefficiencies in under 30 seconds.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onJumpToUpload}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Upload Expense File
                  <ArrowDown className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-500">
                  Free preview of top 2 leaks · Full downloadable PDF from $5
                </span>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-3 gap-6">
              <div>
                <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-[#DC2626]">
                  4.8% – 11%
                </p>
                <p className="mt-1 text-xs text-slate-500">Typical operating spend lost to silent leaks</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-[#0B1220]">
                  &lt; 30 sec
                </p>
                <p className="mt-1 text-xs text-slate-500">From CSV/Excel upload to leak preview</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-[#059669]">
                  $5
                </p>
                <p className="mt-1 text-xs text-slate-500">Starting price to unlock full PDF report</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-white">
              <ResilientImage
                src={HERO_IMG_PATH}
                alt="Small business financial ledger and laptop open on a clean stone desk"
                fallbackTitle="Forensic Expense Audit Desk"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      num: '01.',
      title: 'Upload Excel or CSV Ledger',
      body: 'Export 1 to 12 months of transactions from QuickBooks, Xero, Stripe, Amex, or your business checking account. Column headers are mapped automatically.',
    },
    {
      num: '02.',
      title: 'Automated Forensic Audit',
      body: 'Our audit engine flags exact duplicate charges, overlapping SaaS subscriptions, late payment penalties, silent vendor price increases, and rush-delivery waste.',
    },
    {
      num: '03.',
      title: 'Preview Key Leaks Free',
      body: 'Immediately see your total estimated annualized waste, category leak chart, and the top two findings with exact dollar impact before spending a cent.',
    },
    {
      num: '04.',
      title: 'Unlock & Download Report',
      body: 'Redeem 1 report credit (starting at $5) to reveal every flagged line item, ready-to-send vendor dispute scripts, and your executive PDF + CSV savings pack.',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 border-t border-slate-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#0B1220]">
            How BillLeak exposes silent cash drain
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Built for owners and bookkeepers who want concrete dollar recoveries instead of another monthly dashboard to log into.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((step) => (
            <div key={step.num} className="pt-5 border-t border-slate-300">
              <p className="font-mono tabular-nums text-sm font-semibold text-[#DC2626]">{step.num}</p>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#0B1220]">{step.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        {/* Asymmetric Bento Capability Matrix */}
        <div className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#F8FAFC] border border-slate-200 rounded-xl p-7">
            <p className="text-xs font-medium text-slate-500">01 · Recurring & Duplicate Detection</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0B1220]">
              Duplicate billings, zombie SaaS seats, and overlapping tools
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
              Most 5-to-50 person companies pay for at least two overlapping email, design, or project tools plus seats for former contractors. BillLeak cross-checks vendor cadence, identical same-week charges, and quiet renewal hikes automatically.
            </p>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-7">
            <p className="text-xs font-medium text-slate-500">02 · Missed Payments & Penalties</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0B1220]">
              Late fees, card interest & PCI surcharges
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              Isolates preventable utility penalties, credit card finance charges, and non-qualified merchant processing surcharges that slip past monthly P&L summaries.
            </p>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-7">
            <p className="text-xs font-medium text-slate-500">03 · Pricing Mistakes</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0B1220]">
              Supplier creep & FX spread leaks
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              Flags recurring wholesale invoices creeping up 8–18% over three months, unbundled small-order delivery surcharges, and bank FX wire markups.
            </p>
          </div>

          <div className="lg:col-span-2 bg-[#F8FAFC] border border-slate-200 rounded-xl p-7">
            <p className="text-xs font-medium text-slate-500">04 · Operational Inefficiencies & Outliers</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0B1220]">
              Rush overnight shipping, idle cloud tiers & off-policy anomalies
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
              Surfaces emergency courier habits caused by low reorder points, idle staging servers billing 24/7, and unclassified weekend or personal card spend — paired with exact remediation scripts.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export const ProofCaseStudiesSection: React.FC = () => {
  return (
    <section className="py-20 border-t border-slate-200 bg-[#F8FAFC]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#0B1220]">
            Real recoveries from messy spreadsheets
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Small operators and bookkeeping firms use BillLeak during quarterly closes to recover cash within days.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden border-b border-slate-200">
              <ResilientImage
                src={RETAIL_CASE_IMG_PATH}
                alt="Specialty coffee roastery and cafe counter"
                fallbackTitle="Elemental Roasters & Cafe"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 md:p-7 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs text-slate-500">
                  Hospitality & Retail · 2 locations · Q3 Ledger Audit
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#059669]">
                  $18,420 / year recovered in 90 days
                </p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  “We uploaded a 90-day QuickBooks export on a Sunday night. BillLeak caught a double-billed POS terminal charge running since spring, a legacy Square plan we forgot to cancel, and dairy unit pricing that crept up 19% without notice.”
                </p>
              </div>
              <p className="mt-5 pt-4 border-t border-slate-100 text-xs font-medium text-[#0B1220]">
                Hannah Lindqvist · Co-Founder, Elemental Roasters & Cafe
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden border-b border-slate-200">
              <ResilientImage
                src={AGENCY_CASE_IMG_PATH}
                alt="Independent 12-person design and architecture studio workspace"
                fallbackTitle="Harborline Design Studio"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 md:p-7 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs text-slate-500">
                  Professional Services · 12-person studio · 6-Month Audit
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#059669]">
                  $31,640 / year cut across 3 quarters
                </p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  “Paying $15 for 5 credits saved us over $2,600 every single month. It isolated six unassigned Figma and Adobe licenses, duplicate print invoices, and a 3.4% wire FX spread we replaced the same week.”
                </p>
              </div>
              <p className="mt-5 pt-4 border-t border-slate-100 text-xs font-medium text-[#0B1220]">
                David Chen · Managing Partner, Harborline Architecture & Design
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};

interface FooterProps {
  onNavigate: (view: 'home' | 'report' | 'saved', anchorId?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-slate-200 bg-white py-12">
      <div className="max-w-[1200px] mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <p className="font-display text-lg font-bold text-[#0B1220]">BillLeak</p>
          <p className="mt-1 text-xs text-slate-500">
            Forensic expense leak audits for small businesses, operators, and bookkeeping agencies.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600" aria-label="Footer navigation">
          <a
            href="#audit-tool"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'audit-tool');
            }}
            className="hover:text-[#0B1220] transition-colors"
          >
            Upload Ledger
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'how-it-works');
            }}
            className="hover:text-[#0B1220] transition-colors"
          >
            How It Works
          </a>
          <a
            href="#pricing"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'pricing');
            }}
            className="hover:text-[#0B1220] transition-colors"
          >
            Credit Pricing
          </a>
          <a
            href="#saved-reports"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('saved');
            }}
            className="hover:text-[#0B1220] transition-colors"
          >
            Saved Reports
          </a>
        </nav>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} BillLeak. All rights reserved.
        </p>
      </div>
    </footer>
  );
};
