/**
 * BillLeak Firestore Security Rules — Dirty Dozen Adversarial Specification Suite
 * Verifies every invariant defined in security_spec.md against firestore.rules.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  collection: 'users' | 'reports' | 'creditOrders';
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Free Credit Self-Grant on Signup',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_a', credits: 40, totalReportsUnlocked: 0 },
    reason: 'New wallets must initialize with credits == 0 (charge from day one).',
  },
  {
    id: 2,
    name: 'Arbitrary Credit Inflation Without Order',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { credits: 100, lastOrderId: 'fake_order_123' },
    reason: 'existsAfter check requires matching sibling creditOrders doc created in same batch.',
  },
  {
    id: 3,
    name: 'Mismatched Plan Pricing',
    collection: 'creditOrders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { planId: 'starter', amountUsd: 5, creditsAdded: 40 },
    reason: 'isValidCreditPack strictly couples planId, creditsAdded, and amountUsd.',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on UserWallet',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { displayName: 'Alice', isAdmin: true, unlimitedAi: true },
    reason: 'hasOnly() allowlist rejects all undocumented ghost fields.',
  },
  {
    id: 5,
    name: 'Direct Unlocked Report Creation',
    collection: 'reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'rep_1', ownerId: 'user_a', status: 'unlocked' },
    reason: 'Reports must be created in preview status and unlocked via atomic credit spend.',
  },
  {
    id: 6,
    name: 'Free Report Unlock Without Credit Deduction',
    collection: 'reports',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'unlocked' },
    reason: 'getAfter checks require users/{uid}.credits to decrement by exactly 1 in the same batch.',
  },
  {
    id: 7,
    name: 'Unlocking With Zero Credit Balance',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { credits: -1, totalReportsUnlocked: 1 },
    reason: 'existing().credits >= 1 and data.credits >= 0 reject overdrafts.',
  },
  {
    id: 8,
    name: 'Terminal State Rollback on Unlocked Report',
    collection: 'reports',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'preview', findings: [] },
    reason: 'existing().status == preview terminally locks unlocked reports.',
  },
  {
    id: 9,
    name: 'Cross-Tenant PII Read',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { targetUserId: 'user_a', actorUid: 'user_b' },
    reason: 'isOwner(userId) strictly isolates private user wallets.',
  },
  {
    id: 10,
    name: 'Identity Spoofing on Report Create',
    collection: 'reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'rep_spoof', ownerId: 'user_a', actorUid: 'user_b' },
    reason: 'data.ownerId == request.auth.uid blocks cross-user writes.',
  },
  {
    id: 11,
    name: 'Path Variable ID Poisoning',
    collection: 'reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'bad$id/../../../overflow_' + 'x'.repeat(200) },
    reason: 'isValidId enforces ^[a-zA-Z0-9_-]+$ and <= 128 chars.',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery & Unverified Email',
    collection: 'reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z', emailVerified: false },
    reason: 'isVerified() and incoming().createdAt == request.time enforce temporal and identity integrity.',
  },
];
