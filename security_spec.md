# Reza Sunnah Nikah — Security Specification & Threat Model

## 1. Data Invariants
1. **PII Isolation**: Sensitive fields (guardian phone, WhatsApp number, full home addresses, NID last 4 digits) are stored exclusively in `/profiles/{profileId}/private/details` and can only be read by the profile owner, an authorized Admin/Moderator, or a verified user who holds an existing unlock document at `/profile_unlocks/{uid}_{profileId}`.
2. **Age Floor (18+)**: No matrimonial profile can be created or updated with `age < 18`.
3. **Moderation Gate**: Regular users can only submit profiles with `status: 'pending'` and `isVerified: false`. Public reads/lists on `/profiles` strictly require `resource.data.status == 'approved'`.
4. **Wallet Integrity & Atomicity**: Regular users can initialize their wallet only at `balance == 0`. Users can never self-credit their wallet. Debit updates require exact balance math (`newBalance == oldBalance - debitAmount`, `newBalance >= 0`) and atomic creation of an immutable `/wallet_transactions/{txId}` record.
5. **Payment Idempotency**: Every payment submission atomically claims `/payment_tx_refs/{normalizedTxId}` using `!exists(...)` so no Transaction ID can ever be reused. Users can only submit payments in `status: 'pending'`; only Finance Managers or Admins can approve payments and credit wallets.
6. **Immutable Ledger & Audit Trail**: `/wallet_transactions` and `/admin_audit_logs` forbid all `update` and `delete` operations.
7. **Role-Based Access Control (RBAC)**: Only the bootstrapped Super Admin (`akkasreza01@gmail.com` with `email_verified == true`) or assigned `super_admin` can modify `/user_roles`. Moderators only moderate profiles/reports; Finance Managers only manage wallets/payments/packages; Support Staff only manage support tickets.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Self-Admin Escalation**: Non-admin user writes `{ role: 'super_admin' }` to `/user_roles/{theirUid}` -> DENIED.
2. **Self-Approval / Fake Verified Badge**: Profile owner creates or updates `/profiles/{id}` with `{ status: 'approved', isVerified: true }` -> DENIED.
3. **Underage Profile Submission**: User submits `/profiles/{id}` with `{ age: 16 }` -> DENIED.
4. **Unpaid PII Scraping**: Authenticated non-owner without `/profile_unlocks/{uid}_{profileId}` calls `get` on `/profiles/{profileId}/private/details` -> DENIED.
5. **Self-Wallet Credit**: User updates `/wallets/{theirUid}` setting `balance: 99999` -> DENIED.
6. **Negative Balance Overdraft**: User updates `/wallets/{theirUid}` setting `balance: -10` -> DENIED.
7. **Ledger Tampering**: User or Admin calls `update` or `delete` on `/wallet_transactions/{txId}` -> DENIED.
8. **Fake Payment Approval**: Regular user creates `/payments/{id}` with `status: 'approved'` -> DENIED.
9. **Duplicate Transaction ID Replay**: User submits a second `/payment_tx_refs/{existingTxId}` -> DENIED.
10. **Shadow Field Injection**: User creates `/profiles/{id}` including an unallowed field `{ adminOverride: true }` -> DENIED.
11. **Unverified Email Admin Spoofing**: Token with `email: 'akkasreza01@gmail.com'` and `email_verified: false` attempts admin write -> DENIED.
12. **Blanket Private User Listing**: Regular user attempts `list` on `/users` or `/profiles` without `status == 'approved'` filter -> DENIED.
