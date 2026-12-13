# BillLeak Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Zero Free Unlock Credits on Signup**: Every newly created `/users/{userId}` document MUST initialize with `credits == 0`, `totalReportsUnlocked == 0`, `totalSavingsDiscovered == 0`, and `uid == request.auth.uid == userId`.
2. **Strict PII & Report Isolation**: `/users/{userId}`, `/reports/{reportId}`, and `/creditOrders/{orderId}` are strictly readable and listable only by their authenticated, email-verified owner (`ownerId == request.auth.uid` or `userId == request.auth.uid`). No cross-user reads or blanket `isSignedIn()` list rules exist.
3. **Atomic Credit Pack Purchase**: Credits can only increase on `/users/{userId}` when a matching `/creditOrders/{orderId}` receipt is created in the exact same atomic batch (`existsAfter` + `getAfter`), and `creditsAdded` / `amountUsd` strictly match the 4 official BillLeak tiers (`starter: 1/$5`, `growth: 5/$15`, `business: 15/$29`, `agency: 40/$59`).
4. **Atomic Report Unlock & Terminal State Lock**: Every `/reports/{reportId}` MUST be created in `status == 'preview'`. Transitioning to `status == 'unlocked'` requires an atomic batch decrementing `/users/{uid}.credits` by exactly `1` and setting `lastUnlockedReportId == reportId`. Once `status == 'unlocked'`, the report is terminally locked against further mutation.
5. **Immutable Audit & Billing History**: `/creditOrders/{orderId}` documents cannot be updated or deleted after creation. `createdAt`, `uid`, and `ownerId` are permanently immutable across all collections.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Free Credit Self-Grant on Signup**: `POST /users/{uid}` with `credits: 40` instead of `0`.
2. **Arbitrary Credit Inflation on Update**: `PATCH /users/{uid}` increasing `credits` by `+100` without an atomic matching `/creditOrders/{orderId}`.
3. **Mismatched Plan Pricing**: `POST /creditOrders/{orderId}` with `planId: 'starter'`, `amountUsd: 5`, `creditsAdded: 40`.
4. **Shadow Field Injection on User**: `PATCH /users/{uid}` adding ghost field `isAdmin: true` or `unlimitedAi: true`.
5. **Direct Unlocked Report Creation**: `POST /reports/{reportId}` created directly with `status: 'unlocked'` to bypass paying 1 credit.
6. **Free Report Unlock Without Credit Spend**: `PATCH /reports/{reportId}` setting `status: 'unlocked'` without atomically decrementing `users/{uid}.credits` by 1.
7. **Unlocking With Zero Credits**: Atomic batch attempting `status: 'unlocked'` when `users/{uid}.credits == 0` (would result in `credits: -1`).
8. **Terminal State Rollback**: `PATCH /reports/{reportId}` reverting an `'unlocked'` report back to `'preview'` or mutating `findings`.
9. **Cross-Tenant PII Read**: Authenticated User B attempting `GET /users/{userA}` or `LIST /reports` without matching `ownerId == request.auth.uid`.
10. **Identity Spoofing on Report Create**: Authenticated User B creating `/reports/{id}` with `ownerId: userA`.
11. **Path Variable / ID Poisoning**: Creating `/reports/{200-char-invalid-id}` containing `$` or `/` or exceeding 128 characters.
12. **Client Timestamp Forgery & Unverified Email**: Creating a report with a forged `createdAt` not equal to `request.time`, or writing with `email_verified == false`.
