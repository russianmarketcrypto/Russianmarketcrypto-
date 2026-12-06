# Bread Finance Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unmapped collection/path in Firestore denies all reads and writes by default.
2. **Verified Identity Enforcement**: Every Firestore read and write requires an authenticated user with `request.auth.token.email_verified == true`.
3. **PII & Cross-Tenant Isolation**: `/clients/{clientId}` and `/client_documents/{clientId}` contain sensitive PII (Aadhaar, PAN, bank account numbers, phone numbers, email, selfie). Only the verified owner (`resource.data.ownerUid == request.auth.uid`) or a verified Admin (`isAdmin()`) may read them. List queries are strictly bound to `isAdmin() || resource.data.ownerUid == request.auth.uid`.
4. **Master Gate Relational Sync**:
   - `/client_documents/{clientId}` writes require the parent `/clients/{clientId}` document to exist (`exists()` / `get()`) and belong to the caller (`ownerUid == request.auth.uid`) or `isAdmin()`.
   - `/clients/{clientId}/chat_messages/{msgId}` reads/writes require the parent `/clients/{clientId}` document to exist and belong to `request.auth.uid` or `isAdmin()`.
5. **Privilege Escalation Prevention**: Only `isAdmin()` may alter underwriting `status`, `walletBalance`, `withdrawalPin`, `withdrawalPinSetByAdmin`, or documents inside `/settings/*` and `/admins/*`. A borrower cannot self-approve a loan, credit their own wallet, or create a client document claiming another user's `ownerUid`.
6. **Immutable Ownership & Temporal Integrity**: `id`, `ownerUid`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on creation and `updatedAt == request.time` on updates.
7. **Terminal State Locking**: Once a client record reaches a terminal state (`Rejected`, `Cancelled`, `Deleted`), non-admin writes to `/clients/{clientId}` are rejected.
8. **Size & Key Guarding (Denial-of-Wallet Defense)**: Document IDs match `^[a-zA-Z0-9_\-]+$` (`size() <= 128`), strings enforce strict `.size()` caps matching `firebase-blueprint.json`, `logs` array is bounded (`size() <= 100`), and updates enforce `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Client Read**: Unauthenticated read on `/clients/BF-1001` -> `PERMISSION_DENIED`.
2. **Blanket Client List Scrape**: Authenticated non-admin user queries `collection('clients')` without `where('ownerUid', '==', uid)` -> `PERMISSION_DENIED`.
3. **Email Verification Spoof**: Token has admin email `ramramramramramram395@gmail.com` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: Non-admin user creates `/clients/BF-9999` with `ownerUid: "victim_uid"` -> `PERMISSION_DENIED`.
5. **Ghost / Shadow Field Injection**: Update `/clients/BF-1001` includes `isAdmin: true` or `shadowBypass: 1` -> `PERMISSION_DENIED`.
6. **Self-Approval State Shortcutting**: Borrower updates `/clients/BF-1001` setting `status: "Loan Approved"` or `walletBalance: 500000` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Create `/clients/` with a 300-character invalid ID containing `$` or `/` -> `PERMISSION_DENIED`.
8. **Oversized String Denial-of-Wallet**: Create `/clients/BF-1001` with `fullName` of 5,000 characters -> `PERMISSION_DENIED`.
9. **Orphaned Subcollection / KYC Document**: Write `/client_documents/BF-NO-PARENT` when `/clients/BF-NO-PARENT` does not exist -> `PERMISSION_DENIED`.
10. **Cross-Tenant Chat Hijack**: Non-owner user writes `/clients/BF-OTHER/chat_messages/MSG-1` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create `/clients/BF-1001` with backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Borrower attempts to update `/clients/BF-1001` after admin marked `status == "Cancelled"` -> `PERMISSION_DENIED`.
13. **Russian Market Cloud Vault Isolation**: Only verified `isAdmin()` may read, list, create, update, or delete `/rm_vault/{vaultId}`; any non-admin write or unverified admin token, shadow key, or forged `updatedByUid` / `request.time` -> `PERMISSION_DENIED`.

