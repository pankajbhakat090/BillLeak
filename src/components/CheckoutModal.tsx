import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, X } from 'lucide-react';
import { CREDIT_PLANS, type CreditPlan, type UserWallet } from '../types';

interface CheckoutModalProps {
  isOpen: boolean;
  selectedPlan: CreditPlan;
  wallet: UserWallet | null;
  isSignedIn: boolean;
  onClose: () => void;
  onSelectPlan: (plan: CreditPlan) => void;
  onSignIn: () => Promise<void>;
  onConfirmPurchase: (plan: CreditPlan, billingEmail: string, companyName: string) => Promise<void>;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  selectedPlan,
  wallet,
  isSignedIn,
  onClose,
  onSelectPlan,
  onSignIn,
  onConfirmPurchase,
}) => {
  const [billingEmail, setBillingEmail] = useState(wallet?.email || '');
  const [companyName, setCompanyName] = useState(wallet?.displayName || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<{ planName: string; credits: number } | null>(null);

  useEffect(() => {
    if (wallet) {
      setBillingEmail((prev) => prev || wallet.email);
      setCompanyName((prev) => prev || wallet.displayName);
    }
  }, [wallet]);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessOrder(null);
    }
  }, [isOpen, selectedPlan.id]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSignedIn) {
      await onSignIn();
      return;
    }

    const emailTrim = billingEmail.trim();
    const companyTrim = companyName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setError('Please enter a valid billing receipt email address.');
      return;
    }
    if (companyTrim.length < 2) {
      setError('Please enter your business or account name.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirmPurchase(selectedPlan, emailTrim, companyTrim);
      setSuccessOrder({ planName: selectedPlan.name, credits: selectedPlan.credits });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete credit purchase.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1220]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 md:p-8 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 id="checkout-modal-title" className="font-display text-xl font-semibold text-[#0B1220]">
              Purchase Report Credits
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              One-time credit pack · No recurring charges · Instant unlock access
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1.5 text-slate-500 hover:text-[#0B1220] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successOrder ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto" />
            <h3 className="mt-3 font-display text-xl font-semibold text-[#0B1220]">
              {successOrder.credits} {successOrder.credits === 1 ? 'Credit' : 'Credits'} Added
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Your {successOrder.planName} credit pack is active and saved to your BillLeak wallet. You can now unlock full reports and export PDFs immediately.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Return to Audit
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-5">
            {/* Compact Plan Switcher */}
            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">Select Credit Pack</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CREDIT_PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onSelectPlan(plan)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      plan.id === selectedPlan.id
                        ? 'border-[#0B1220] bg-[#0B1220] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] text-[#0B1220] hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-semibold">{plan.name}</p>
                    <p className="mt-0.5 font-mono tabular-nums text-sm font-bold">${plan.priceUsd}</p>
                    <p
                      className={`text-[11px] font-mono tabular-nums ${
                        plan.id === selectedPlan.id ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {plan.credits} {plan.credits === 1 ? 'report' : 'reports'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {!isSignedIn ? (
              <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                <p className="text-sm font-medium text-[#0B1220]">Sign in to hold your credit balance</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Credits and unlocked audit reports are saved securely to your Google account so you can access them across sessions.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="mt-3 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-company" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Company or Account Name
                    </label>
                    <input
                      id="checkout-company"
                      type="text"
                      required
                      maxLength={120}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Northwind Roasters LLC"
                      className="w-full px-3 py-2 text-sm text-[#0B1220] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1220]"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Receipt Email
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      required
                      maxLength={200}
                      value={billingEmail}
                      onChange={(e) => setBillingEmail(e.target.value)}
                      placeholder="finance@company.com"
                      className="w-full px-3 py-2 text-sm text-[#0B1220] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1220]"
                    />
                  </div>
                </div>

                {/* Order Total Breakdown */}
                <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">
                      {selectedPlan.name} Pack ({selectedPlan.credits} {selectedPlan.credits === 1 ? 'report credit' : 'report credits'})
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0B1220]">
                      ${selectedPlan.priceUsd}.00
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Unit cost</span>
                    <span className="font-mono tabular-nums">{selectedPlan.pricePerReport}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-semibold text-[#0B1220]">
                    <span>Total Due Today</span>
                    <span className="font-mono tabular-nums text-base">${selectedPlan.priceUsd}.00 USD</span>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#059669] mt-0.5" />
                  <span>
                    Instant sandbox checkout enabled — no real payment card is charged. Credits and receipts are recorded directly to your Firestore wallet.
                  </span>
                </div>

                {error && (
                  <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isSubmitting
                    ? 'Issuing Credits...'
                    : `Complete Purchase — $${selectedPlan.priceUsd}.00`}
                </button>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
