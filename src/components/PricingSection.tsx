import React from 'react';
import { Check } from 'lucide-react';
import { CREDIT_PLANS, type CreditPlan } from '../types';

interface PricingSectionProps {
  currentCredits: number | null;
  onSelectPlan: (plan: CreditPlan) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  currentCredits,
  onSelectPlan,
}) => {
  return (
    <section id="pricing" className="py-20 border-t border-slate-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#0B1220]">
              Pay per report. Zero subscription bloat.
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              We charge by the report credit instead of selling unlimited subscriptions you forget to cancel. Preview your top leaks free, then spend 1 credit to unlock the full audit and downloadable PDF report.
            </p>
          </div>
          {currentCredits !== null && (
            <div className="text-sm text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
              Current balance: <strong className="text-[#0B1220]">{currentCredits} {currentCredits === 1 ? 'credit' : 'credits'}</strong>
            </div>
          )}
        </div>

        {/* 4 Credit Plans Grid */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {CREDIT_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                plan.recommended
                  ? 'bg-[#0B1220] text-white border-[#0B1220]'
                  : 'bg-[#F8FAFC] text-[#0B1220] border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold">{plan.name}</h3>
                  {plan.recommended && (
                    <span className="text-xs font-medium text-emerald-400">Most Popular</span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    plan.recommended ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {plan.audience}
                </p>

                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-4xl font-bold tracking-tight">
                    ${plan.priceUsd}
                  </span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      plan.recommended ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    for {plan.credits} {plan.credits === 1 ? 'report' : 'reports'}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs font-mono tabular-nums ${
                    plan.recommended ? 'text-emerald-400' : 'text-[#059669]'
                  }`}
                >
                  {plan.pricePerReport}
                </p>

                <p
                  className={`mt-4 text-sm leading-relaxed ${
                    plan.recommended ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5 pt-5 border-t border-current/10">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs leading-relaxed">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          plan.recommended ? 'text-emerald-400' : 'text-[#059669]'
                        }`}
                      />
                      <span className={plan.recommended ? 'text-slate-200' : 'text-slate-700'}>
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectPlan(plan)}
                className={`mt-8 w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  plan.recommended
                    ? 'bg-white text-[#0B1220] hover:bg-slate-100'
                    : 'bg-[#0B1220] text-white hover:bg-slate-800'
                }`}
              >
                Buy {plan.name} — ${plan.priceUsd}
              </button>
            </div>
          ))}
        </div>

        {/* Concrete Comparison Table */}
        <div className="mt-14 overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Plan Comparison</th>
                <th className="py-3.5 px-4 font-mono tabular-nums">Starter ($5)</th>
                <th className="py-3.5 px-4 font-mono tabular-nums">Growth ($15)</th>
                <th className="py-3.5 px-4 font-mono tabular-nums">Business ($29)</th>
                <th className="py-3.5 px-4 font-mono tabular-nums">Agency ($59)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-slate-700 bg-white">
              <tr>
                <td className="py-3.5 px-5 font-medium text-[#0B1220]">Full Unlocked Reports</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">1 report</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">5 reports</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">15 reports</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">40 reports</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-[#0B1220]">Effective Unit Price</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">$5.00</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">$3.00</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">$1.93</td>
                <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#059669]">$1.48</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-[#0B1220]">Max Rows per File</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">5,000 rows</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">5,000 rows</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">5,000 rows</td>
                <td className="py-3.5 px-4 font-mono tabular-nums">5,000 rows</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-[#0B1220]">PDF + CSV Savings Exports</td>
                <td className="py-3.5 px-4">Included</td>
                <td className="py-3.5 px-4">Included</td>
                <td className="py-3.5 px-4">Included</td>
                <td className="py-3.5 px-4">Client-ready</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-[#0B1220]">Credit Expiration</td>
                <td className="py-3.5 px-4">Never expires</td>
                <td className="py-3.5 px-4">Never expires</td>
                <td className="py-3.5 px-4">Never expires</td>
                <td className="py-3.5 px-4">Never expires</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
