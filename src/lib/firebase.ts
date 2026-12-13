import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AuditReportData, CreditOrder, CreditPlan, UserWallet } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function clampString(val: string, maxLen: number, fallback: string): string {
  const cleaned = (val ?? '').trim();
  if (!cleaned) return fallback.slice(0, maxLen);
  return cleaned.slice(0, maxLen);
}

function makeValidId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function timestampToIso(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function ensureUserWallet(
  uid: string,
  email: string,
  displayName: string
): Promise<UserWallet> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserWallet;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const walletPayload = {
    uid,
    email: clampString(email, 200, 'user@example.com'),
    displayName: clampString(displayName, 120, 'Business Owner'),
    credits: 0,
    totalReportsUnlocked: 0,
    totalSavingsDiscovered: 0,
    lastOrderId: '',
    lastUnlockedReportId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, walletPayload);
    return {
      ...walletPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserWallet(uid: string): Promise<UserWallet | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserWallet) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePreviewReport(
  uid: string,
  report: Omit<AuditReportData, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<AuditReportData> {
  const id = makeValidId('rep');
  const path = `reports/${id}`;

  const sanitizedCategoryBreakdown = report.categoryBreakdown.slice(0, 10).map((item) => ({
    category: item.category,
    label: clampString(item.label, 80, 'Expenses'),
    annualWaste: Math.max(0, Number(item.annualWaste) || 0),
    findingCount: Math.max(0, Math.round(Number(item.findingCount) || 0)),
  }));

  const sanitizedFindings = report.findings.slice(0, 30).map((f, idx) => ({
    id: makeValidId(`f${idx}`),
    title: clampString(f.title, 160, 'Expense anomaly'),
    category: f.category,
    severity: f.severity,
    monthlyImpact: Math.max(0, Number(f.monthlyImpact) || 0),
    annualImpact: Math.max(0, Number(f.annualImpact) || 0),
    summary: clampString(f.summary, 600, 'Potential recurring or unusual expense leak detected.'),
    evidence: clampString(f.evidence, 600, 'Flagged across uploaded ledger entries.'),
    actionPlan: clampString(f.actionPlan, 600, 'Review vendor invoice and request billing adjustment.'),
    vendorScript: clampString(f.vendorScript, 800, 'Request an itemized review and credit for duplicate or unused charges.'),
    affectedTransactions: (f.affectedTransactions || []).slice(0, 8).map((tx) => ({
      date: clampString(tx.date, 30, 'N/A'),
      vendor: clampString(tx.vendor, 100, 'Unknown Vendor'),
      amount: Number(tx.amount) || 0,
      note: clampString(tx.note, 160, ''),
    })),
  }));

  const payload = {
    id,
    ownerId: uid,
    fileName: clampString(report.fileName, 160, 'expenses.csv'),
    businessName: clampString(report.businessName, 120, 'Uploaded Business Ledger'),
    currency: clampString(report.currency, 10, 'USD'),
    dateRange: clampString(report.dateRange, 80, 'Uploaded Period'),
    transactionCount: Math.max(1, Math.min(100000, Math.round(report.transactionCount || 1))),
    totalSpend: Math.max(0, Number(report.totalSpend) || 0),
    estimatedAnnualWaste: Math.max(0, Number(report.estimatedAnnualWaste) || 0),
    estimatedMonthlyWaste: Math.max(0, Number(report.estimatedMonthlyWaste) || 0),
    findingsCount: Math.min(50, sanitizedFindings.length),
    status: 'preview' as const,
    executiveSummary: clampString(
      report.executiveSummary,
      2000,
      'Forensic review of uploaded business expenses identified recoverable spend leaks.'
    ),
    categoryBreakdown: sanitizedCategoryBreakdown,
    findings: sanitizedFindings,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reports', id), payload);
    return {
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function purchaseCreditPack(
  wallet: UserWallet,
  plan: CreditPlan,
  billingEmail: string,
  companyName: string
): Promise<{ updatedWallet: UserWallet; order: CreditOrder }> {
  const orderId = makeValidId('ord');
  const orderPath = `creditOrders/${orderId}`;
  const userRef = doc(db, 'users', wallet.uid);
  const orderRef = doc(db, 'creditOrders', orderId);

  const orderPayload = {
    id: orderId,
    ownerId: wallet.uid,
    planId: plan.id,
    planName: clampString(plan.name, 40, plan.name),
    creditsAdded: plan.credits,
    amountUsd: plan.priceUsd,
    billingEmail: clampString(billingEmail, 200, wallet.email),
    companyName: clampString(companyName, 120, wallet.displayName),
    status: 'completed' as const,
    createdAt: serverTimestamp(),
  };

  const nextCredits = wallet.credits + plan.credits;

  const batch = writeBatch(db);
  batch.set(orderRef, orderPayload);
  batch.update(userRef, {
    credits: nextCredits,
    lastOrderId: orderId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      updatedWallet: {
        ...wallet,
        credits: nextCredits,
        lastOrderId: orderId,
      },
      order: {
        ...orderPayload,
        createdAtIso: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function unlockReportWithCredit(
  wallet: UserWallet,
  report: AuditReportData
): Promise<{ updatedWallet: UserWallet; updatedReport: AuditReportData }> {
  if (wallet.credits < 1) {
    throw new Error('Insufficient credits. Purchase a credit pack to unlock this report.');
  }
  if (report.status === 'unlocked') {
    return { updatedWallet: wallet, updatedReport: report };
  }

  const userRef = doc(db, 'users', wallet.uid);
  const reportRef = doc(db, 'reports', report.id);

  const nextCredits = wallet.credits - 1;
  const nextUnlocked = wallet.totalReportsUnlocked + 1;
  const nextSavings = Number((wallet.totalSavingsDiscovered + report.estimatedAnnualWaste).toFixed(2));

  const batch = writeBatch(db);
  batch.update(userRef, {
    credits: nextCredits,
    totalReportsUnlocked: nextUnlocked,
    totalSavingsDiscovered: nextSavings,
    lastUnlockedReportId: report.id,
    updatedAt: serverTimestamp(),
  });
  batch.update(reportRef, {
    status: 'unlocked',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      updatedWallet: {
        ...wallet,
        credits: nextCredits,
        totalReportsUnlocked: nextUnlocked,
        totalSavingsDiscovered: nextSavings,
        lastUnlockedReportId: report.id,
      },
      updatedReport: {
        ...report,
        status: 'unlocked',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${report.id}`);
  }
}

export async function fetchUserReports(uid: string): Promise<AuditReportData[]> {
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as AuditReportData;
      return {
        ...data,
        createdAtIso: timestampToIso(data.createdAt),
      };
    });
  } catch (error) {
    // Fallback query without composite index if index is still building
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(collection(db, path), where('ownerId', '==', uid), limit(40));
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => {
            const data = d.data() as AuditReportData;
            return {
              ...data,
              createdAtIso: timestampToIso(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<CreditOrder[]> {
  const path = 'creditOrders';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as CreditOrder;
      return {
        ...data,
        createdAtIso: timestampToIso(data.createdAt),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(collection(db, path), where('ownerId', '==', uid), limit(30));
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => {
            const data = d.data() as CreditOrder;
            return {
              ...data,
              createdAtIso: timestampToIso(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserReport(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
