import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  Footer,
  HeroSection,
  HowItWorksSection,
  ProofCaseStudiesSection,
} from './components/LandingSections';
import { PricingSection } from './components/PricingSection';
import { ReportWorkspace } from './components/ReportWorkspace';
import { SavedReportsView } from './components/SavedReportsView';
import { TopBar, type AppView } from './components/TopBar';
import { UploadAuditPanel } from './components/UploadAuditPanel';
import {
  auth,
  deleteUserReport,
  ensureUserWallet,
  fetchUserOrders,
  fetchUserReports,
  purchaseCreditPack,
  savePreviewReport,
  signInWithGoogle,
  signOutUser,
  unlockReportWithCredit,
} from './lib/firebase';
import {
  CREDIT_PLANS,
  type AuditReportData,
  type CreditOrder,
  type CreditPlan,
  type LedgerPreScan,
  type UserWallet,
} from './types';

function BillLeakApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [wallet, setWallet] = useState<UserWallet | null>(null);
  const [savedReports, setSavedReports] = useState<AuditReportData[]>([]);
  const [creditOrders, setCreditOrders] = useState<CreditOrder[]>([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [activeReport, setActiveReport] = useState<AuditReportData | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<CreditPlan>(CREDIT_PLANS[1]); // Growth ($15 / 5 reports)

  const syncUserCloudData = useCallback(async (firebaseUser: User) => {
    setIsLoadingCloud(true);
    try {
      const userWallet = await ensureUserWallet(
        firebaseUser.uid,
        firebaseUser.email || 'user@billleak.app',
        firebaseUser.displayName || 'Business Owner'
      );
      setWallet(userWallet);

      const [reportsList, ordersList] = await Promise.all([
        fetchUserReports(firebaseUser.uid),
        fetchUserOrders(firebaseUser.uid),
      ]);
      setSavedReports(reportsList);
      setCreditOrders(ordersList);
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void syncUserCloudData(nextUser);
      } else {
        setWallet(null);
        setSavedReports([]);
        setCreditOrders([]);
      }
    });
    return unsubscribe;
  }, [syncUserCloudData]);

  // If a guest ran a preview report and then signs in, automatically persist it to their Firestore account so they can unlock it cleanly
  useEffect(() => {
    if (!authReady || !user || !wallet || !activeReport) return;
    if (activeReport.ownerId === 'guest') {
      const guestReport = activeReport;
      void (async () => {
        const persisted = await savePreviewReport(user.uid, {
          fileName: guestReport.fileName,
          businessName: guestReport.businessName,
          currency: guestReport.currency,
          dateRange: guestReport.dateRange,
          transactionCount: guestReport.transactionCount,
          totalSpend: guestReport.totalSpend,
          estimatedAnnualWaste: guestReport.estimatedAnnualWaste,
          estimatedMonthlyWaste: guestReport.estimatedMonthlyWaste,
          findingsCount: guestReport.findingsCount,
          executiveSummary: guestReport.executiveSummary,
          categoryBreakdown: guestReport.categoryBreakdown,
          findings: guestReport.findings,
        });
        setActiveReport(persisted);
        setSavedReports((prev) => [persisted, ...prev]);
      })();
    }
  }, [authReady, user, wallet, activeReport]);

  const handleSignIn = async () => {
    try {
      setUnlockError(null);
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setUnlockError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveReport(null);
    setActiveView('home');
  };

  const handleNavigate = (view: AppView, anchorId?: string) => {
    setActiveView(view);
    if (view === 'home' && anchorId) {
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRunAudit = async (preScan: LedgerPreScan) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setUnlockError(null);
    setAnalysisStage(`Analyzing ${preScan.transactionCount.toLocaleString()} transactions for spending leaks...`);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preScan }),
      });

      const payload = (await res.json()) as {
        report?: Omit<AuditReportData, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>;
        error?: string;
      };

      if (!res.ok || !payload.report) {
        throw new Error(payload.error || 'Expense audit failed. Please check your file and retry.');
      }

      setAnalysisStage('Preparing your forensic preview report...');

      if (user && wallet) {
        const saved = await savePreviewReport(user.uid, payload.report);
        setSavedReports((prev) => [saved, ...prev]);
        setActiveReport(saved);
      } else {
        const guestReport: AuditReportData = {
          ...payload.report,
          id: `guest_${Date.now()}`,
          ownerId: 'guest',
          status: 'preview',
          createdAtIso: new Date().toISOString(),
        };
        setActiveReport(guestReport);
      }

      setActiveView('report');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to complete forensic analysis.'
      );
    } finally {
      setIsAnalyzing(false);
      setAnalysisStage('');
    }
  };

  const handleUnlockActiveReport = async () => {
    if (!user || !wallet || !activeReport) return;
    setUnlockError(null);

    if (activeReport.ownerId === 'guest') {
      setUnlockError('Syncing your report to your account. Please try again in one second.');
      return;
    }

    if (wallet.credits < 1) {
      setCheckoutOpen(true);
      return;
    }

    setIsUnlocking(true);
    try {
      const { updatedWallet, updatedReport } = await unlockReportWithCredit(wallet, activeReport);
      setWallet(updatedWallet);
      setActiveReport(updatedReport);
      setSavedReports((prev) =>
        prev.map((r) => (r.id === updatedReport.id ? updatedReport : r))
      );
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Failed to unlock report.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleConfirmPurchase = async (
    plan: CreditPlan,
    billingEmail: string,
    companyName: string
  ) => {
    if (!wallet) {
      throw new Error('Please sign in first to purchase credits.');
    }
    const { updatedWallet, order } = await purchaseCreditPack(
      wallet,
      plan,
      billingEmail,
      companyName
    );
    setWallet(updatedWallet);
    setCreditOrders((prev) => [order, ...prev]);
  };

  const handleDeleteReport = async (reportId: string) => {
    await deleteUserReport(reportId);
    setSavedReports((prev) => prev.filter((r) => r.id !== reportId));
    if (activeReport?.id === reportId) {
      setActiveReport(null);
      setActiveView('saved');
    }
  };

  const handleSelectPlan = (plan: CreditPlan) => {
    setSelectedPlan(plan);
    setCheckoutOpen(true);
  };

  const handleTopBarPrimaryAction = () => {
    if (!user) {
      void handleSignIn();
    } else {
      setCheckoutOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1220]">
      <TopBar
        activeView={activeView}
        isSignedIn={!!user}
        onNavigate={handleNavigate}
        onPrimaryAction={handleTopBarPrimaryAction}
      />

      <main className="flex-1">
        {activeView === 'report' && activeReport ? (
          <ReportWorkspace
            report={activeReport}
            wallet={wallet}
            isSignedIn={!!user}
            isUnlocking={isUnlocking}
            unlockError={unlockError}
            onBack={() => handleNavigate('home', 'audit-tool')}
            onUnlockReport={handleUnlockActiveReport}
            onOpenBuyCredits={() => setCheckoutOpen(true)}
            onSignIn={handleSignIn}
          />
        ) : activeView === 'saved' ? (
          <SavedReportsView
            isSignedIn={!!user}
            isLoadingData={isLoadingCloud}
            wallet={wallet}
            reports={savedReports}
            orders={creditOrders}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenReport={(rep) => {
              setActiveReport(rep);
              setUnlockError(null);
              setActiveView('report');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onDeleteReport={handleDeleteReport}
            onStartNewUpload={() => handleNavigate('home', 'audit-tool')}
            onOpenBuyCredits={() => setCheckoutOpen(true)}
          />
        ) : (
          <>
            <HeroSection onJumpToUpload={() => handleNavigate('home', 'audit-tool')} />

            {/* Workspace Upload Panel directly below Hero Split */}
            <section className="pb-20">
              <div className="max-w-[1200px] mx-auto px-6">
                {/* Inline Signed-In Context Bar (below fold, never cluttering TopBar) */}
                {authReady && user && wallet && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 px-1">
                    <div>
                      Signed in as <span className="font-medium text-[#0B1220]">{wallet.email}</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0B1220]">
                        {wallet.credits} {wallet.credits === 1 ? 'report credit' : 'report credits'} available
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      {activeReport && (
                        <button
                          type="button"
                          onClick={() => setActiveView('report')}
                          className="font-medium text-[#0B1220] hover:underline cursor-pointer"
                        >
                          Resume latest audit ({activeReport.businessName}) →
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveView('saved')}
                        className="hover:text-[#0B1220] hover:underline cursor-pointer"
                      >
                        Saved Reports ({savedReports.length})
                      </button>
                    </div>
                  </div>
                )}

                <UploadAuditPanel
                  isAnalyzing={isAnalyzing}
                  analysisStage={analysisStage}
                  errorMessage={analysisError}
                  onRunAudit={handleRunAudit}
                  onClearError={() => setAnalysisError(null)}
                />
              </div>
            </section>

            <HowItWorksSection />
            <ProofCaseStudiesSection />
            <PricingSection
              currentCredits={wallet ? wallet.credits : null}
              onSelectPlan={handleSelectPlan}
            />
          </>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <CheckoutModal
        isOpen={checkoutOpen}
        selectedPlan={selectedPlan}
        wallet={wallet}
        isSignedIn={!!user}
        onClose={() => setCheckoutOpen(false)}
        onSelectPlan={setSelectedPlan}
        onSignIn={handleSignIn}
        onConfirmPurchase={handleConfirmPurchase}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BillLeakApp />
    </ErrorBoundary>
  );
}
