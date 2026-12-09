# Reza Sunnah Nikah (রেজা সুন্নাহ নিকাহ)

> **সুন্নাহর আলোকে জীবনসঙ্গী খুঁজুন** — A production-grade, Shariah-guided Islamic Matrimonial & Marriage Management Platform.

## Key Capabilities

- **Islamic Matrimonial Categories**: Groom (`পাত্র খুঁজুন`), Bride (`পাত্রী খুঁজুন`), and Special Marriage Services (`বিশেষ বিবাহ সেবা` covering Divorced Female/Male, Widow/Widower, Second Marriage, and Polygamy Interested). Pre-planned Halala/Hilla arrangements are strictly prohibited.
- **16-Filter Advanced Search**: Filter approved profiles by Gender, Age (18+ enforced), Height, Marital Status, Division, 64 Districts, Upazila, Education Medium, Madrasa Degree, General Education, Profession, Religious Practice, Family Background, Preferred District, Profile ID (`RSN-XXXXX`), Verified Only, and Favourites.
- **9-Step Biodata Submission Wizard**: Progress-tracked submission with strict age >= 18 verification, explicit photo consent, isolated private guardian contact storage, and mandatory Admin Moderation (`status: pending` until approved).
- **Zero-Trust PII Isolation**: Public profile cards contain zero phone numbers, full addresses, or NID data. Private details live in `/profiles/{profileId}/private/details` and are guarded by Firestore Security Rules requiring ownership, moderator/admin role, or an atomic `/profile_unlocks/{uid}_{profileId}` receipt.
- **Atomic Wallet, Idempotent Payments & Subscriptions**:
  - 5 admin-configurable recharge packages (Starter ৳50 to Platinum ৳1000).
  - Manual bKash / Nagad / Rocket verification with unique Transaction ID locks (`/payment_tx_refs/{txId}`) preventing duplicate submissions.
  - Automated gateways display **Configuration Required** until server-side credentials are configured (zero fake payment success).
  - Atomic profile unlock transactions preventing double charging, plus `jsPDF` biodata export.
  - Separate Membership Subscriptions (`FREE`, `SILVER`, `GOLD`, `PREMIUM`, `VIP`) that preserve remaining wallet credits upon expiry.
- **Role-Based Admin Console (RBAC) & Immutable Audit Logs**: Supports `super_admin`, `admin`, `moderator`, `finance_manager`, and `support_staff` with strict permission scoping and append-only audit logs.

## Admin Setup Guide

1. Sign in with Google using the bootstrapped Super Admin account configured in `firestore.rules`.
2. Open **অ্যাডমিন প্যানেল** from the top navigation bar.
3. Click **প্ল্যাটফর্ম ক্যাটালগ ইনিশিয়ালাইজ করুন** to persist default website settings, unlock pricing, recharge packages, and subscription plans into Firestore.
4. Assign additional `moderator`, `finance_manager`, or `support_staff` roles under **ইউজার ও রোলস**.

## Vercel Deployment Guide

1. Push this repository to GitHub/GitLab and import into Vercel.
2. `vercel.json` is preconfigured with `npm run build`, `dist` output, SPA rewrites, and security headers.
3. Configure environment variables from `.env.example` in Vercel Project Settings (never commit secrets).
4. Admin Intelligence-এর API ব্যবহার করতে Vercel-এ `FIREBASE_SERVICE_ACCOUNT_JSON` অবশ্যই Secret হিসেবে সেট করুন।

## Security Rules Verification

Firestore security rules are maintained in `firestore.rules` and linted via `@firebase/eslint-plugin-security-rules`:

```bash
npx eslint firestore.rules
```

## Admin Console Upgrade (December 2026)

The Admin Console now includes an **Analytics & Reports** tab for finance-authorized staff with:
- approved payment totals for today, last 7 days, and last 30 days;
- a seven-day revenue bar chart based on currently loaded approved payment records;
- pending/approved/rejected payment counts;
- CSV exports for payment records and the wallet transaction ledger (UTF-8 BOM for spreadsheet compatibility);
- a heuristic duplicate-profile review list (same account UID, date of birth, and gender); duplicates are flagged for human review and are not automatically removed.

Profile, payment, and user directories also have client-side search fields.

**Important reporting limitation:** the existing dashboard fetches a bounded dataset (up to 200 records per collection, audit logs up to 120). Therefore these analytics are a current-dataset snapshot, not a complete accounting ledger for a large production service. Before relying on them for accounting, implement paginated server-side aggregation (for example Cloud Functions + scheduled daily/monthly summaries) and reconcile against gateway settlement statements.

**Financial security note:** Phase 2 moves payment approval/rejection, admin wallet adjustments, and refund mutations to authenticated Vercel Serverless Functions using Firebase Admin SDK. Browser Firestore rules deny direct finance-staff wallet credit/debit, ledger creation, and payment review writes. Member-initiated wallet spending still uses the existing atomic Firestore transaction rules. Test the deployed rules with the Firebase Emulator before production.

The earlier Admin Intelligence foundation has now been connected to the admin console. See the feature and limitation notes below.

## Firebase + Vercel combined architecture

The application is deployed as a Vite static site on Vercel. Firebase remains the identity and data platform (Firebase Authentication + Cloud Firestore). Sensitive admin operations are routed through Vercel Serverless Functions under `/api`, which verify Firebase ID tokens with the Firebase Admin SDK. This lets the project use Vercel's server runtime as its trusted API layer without requiring Firebase Cloud Functions or a Supabase project.

### Admin Intelligence API foundation

- `POST /api/marriage-proposals` — authenticated members can submit a proposal for an approved profile; duplicate pending proposals are blocked.
- `GET /api/admin/intelligence?collection=verification_cases`
- `POST /api/admin/intelligence` with `{ "collection": "...", "data": { ... } }`
- `PATCH /api/admin/intelligence` with `{ "collection": "...", "id": "...", "data": { ... } }`

Allowed collections: `verification_cases`, `marriage_proposals`, `guardian_records`, `profile_correction_requests`, `featured_profiles`, and restricted `users` account updates. Requests require a verified Firebase user with an authorized staff role. User account changes and guardian-record reads/writes are restricted to Admin/Super Admin; other intelligence workflows are available to Admin/Super Admin/Moderator. Writes are audited to `admin_audit_logs`. Direct browser access to these new collections remains denied by the default-deny Firestore Rules; the Admin SDK is used only inside the protected Vercel API.

### Vercel setup

1. Keep the Firebase web app configuration in `firebase-applet-config.json` (it is browser configuration, not a service-account secret).
2. In Firebase Console, create a service account for the same Firebase project and download its JSON key.
3. In Vercel → Project → Settings → Environment Variables, add `FIREBASE_SERVICE_ACCOUNT_JSON` as a **Secret** for Production, Preview, and Development as needed. Paste the entire service-account JSON as its value. Never add a `VITE_` prefix and never commit the key.
4. Install dependencies and deploy from the linked Vercel project. The Vercel API functions require the `firebase-admin` dependency.
5. Confirm `https://YOUR_DOMAIN/api/health` returns the Vercel/Firebase service status.

### Free-tier and security notes

- Firebase Spark includes no-cost quotas for Firestore and most Authentication providers. When a paid-product quota is exceeded, that product can be disabled for the rest of the billing period. See Firebase's current pricing documentation before launch.
- Vercel Functions are subject to the limits of the Vercel plan. Keep request sizes and function execution within the plan limits.
- This setup deliberately does not use Firebase Cloud Functions. Vercel Functions provide the trusted server-side layer instead.
- The service-account key is highly privileged. Restrict access to the Vercel project and rotate the key if exposed.
- The Admin Intelligence console includes verification review and duplicate-profile flagging, member-submitted marriage proposals with an admin review queue, restricted guardian records (including existing private profile guardian details), profile-correction requests with an allowlisted JSON correction apply flow, featured-profile records published in the public homepage spotlight, and user account activation/suspension controls with privacy-state visibility.
- User suspension is enforced by both Firestore Rules and the Vercel API when `users/{uid}.isActive` is false.
- Guardian records are sensitive personal data and are restricted to Admin/Super Admin. Do not store NID images or raw identity documents in notes; use a private, access-controlled document store if document upload is added.
- The current admin lists are bounded to 100 records per intelligence collection and the main dashboard user/profile datasets remain bounded. Add cursor pagination before large-scale production.
- This release does not yet provide direct identity-document upload, automatic guardian SMS/email, a two-sided proposal acceptance/decline experience for the recipient, or a scheduler that automatically deactivates expired featured records (expired records are filtered from the homepage). Those require further end-to-end work and deployment tests.
- Supabase has been removed from the project package; Firebase + Vercel is the only configured backend architecture.

## Financial Intelligence — Phase 2 (December 2026)

Financial admin mutations now run through `api/admin/finance.js` (Vercel Serverless Functions) using Firebase Admin SDK. This is intentionally the server-side equivalent for this Vercel + Firebase deployment; it does **not** deploy Firebase Cloud Functions and does not require enabling the Firebase Blaze plan for Cloud Functions.

### Implemented finance actions

- `GET /api/admin/finance` — bounded finance snapshot: up to 500 latest payments, wallet ledger rows, subscriptions, wallets, and refunds; includes approved revenue summaries, active/expired subscription counts, and reconciliation flags.
- `POST /api/admin/finance` with `action: review_payment` — server-side payment approval/rejection. Recharge approval credits the wallet and writes an immutable ledger row in the same Firestore transaction. Subscription approval creates an active subscription from the referenced active plan.
- `POST /api/admin/finance` with `action: adjust_wallet` — server-side manual credit/debit, idempotency key, balance arithmetic, and immutable ledger row.
- `POST /api/admin/finance` with `action: request_refund` — one refund record per payment. Wallet-recharge credits are reversed atomically if the user's wallet has enough credits. Subscription refunds cancel the linked subscription.
- `POST /api/admin/finance` with `action: complete_refund` — Admin/Super Admin records the external bKash/Nagad/Rocket refund reference and marks the refund complete.
- Finance actions create audit records and member notifications.
- Firestore client rules no longer permit client-side finance staff to approve payments, credit/debit wallets, or write wallet ledger rows. The trusted Vercel API uses Firebase Admin SDK and bypasses client rules.
- Analytics view includes monthly revenue summary, reconciliation warnings, refund status, subscription metrics, CSV files that open in Excel, and a PDF financial summary.

### Important operational boundaries

- The refund workflow does **not** send money back to bKash/Nagad/Rocket automatically. Staff must perform the actual external payout and then record its reference in the Admin Console. For wallet recharge refunds, the corresponding credits are reversed immediately; the cash payout remains pending until staff completes it.
- Payment gateway settlement is not automatically reconciled with bKash/Nagad/Rocket or SSLCOMMERZ. Current reconciliation detects missing internal credit/subscription records, duplicate transaction IDs, and stale pending payments in the loaded dataset; gateway statement import/API integration remains a separate task.
- Excel exports are UTF-8 CSV files compatible with Microsoft Excel, not native `.xlsx` workbooks. PDF report uses English text because jsPDF's default font does not include Bengali glyphs.
- Financial snapshots are bounded to the latest 500 records per collection. The UI explicitly flags when a collection reaches this limit. Full accounting-grade reporting needs cursor pagination and server-side date-range aggregation.
- `FIREBASE_SERVICE_ACCOUNT_JSON` must be configured as a Vercel server-side secret. Never expose it through a `VITE_` variable or commit it to source control.
- Test the full payment/refund lifecycle against a Firebase staging project before production. This environment could syntax-check the API and transpile TSX, but could not run a complete dependency-installed production build or live Firebase transaction tests.


## Complete Management Upgrade (Phase 3 — December 2026)

This phase keeps the existing React + Vite frontend, Vercel Serverless API, Firebase Authentication and Firestore database. Supabase is not used.

### Added management areas
- Custom staff permissions stored in `staff_permissions/{uid}`. Only the Super Admin can assign these permissions, and the selected role must match the existing `user_roles/{uid}` record. The optional `admin_core` permission is intentionally broad; do not grant it unless full admin-level Firestore access is intended. The server checks permissions on the Admin Intelligence, Financial Intelligence and Management APIs.
- Login history records successful authenticated app sessions from deployment onward. The log stores UID, email, sign-in provider, user-agent and server timestamp; it does not store raw IP addresses or failed sign-in attempts.
- Homepage banner, FAQ and Islamic guidance CMS collections. Published content is served by `/api/public/content` and rendered on the homepage / guidance page.
- Notification Center supports a single-user notification or a broadcast capped at 400 active accounts per request.
- Maintenance Mode stores a public message and blocks non-admin app views while allowing the admin route.
- Profile expiry dates are saved as `expiresAt`; expired approved profiles are hidden by the public profile fetch and by the expiry sweep. A daily Vercel Cron route is configured at `/api/cron/profile-expiry`.
- Suspended members can submit an appeal through `/api/account/appeals`; an approved appeal reactivates the member account.

### Required Vercel environment variables
- `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase service-account JSON, stored only as a server-side secret.
- `CRON_SECRET` — a long random secret used by the scheduled profile-expiry endpoint.

### Deployment steps
1. Deploy the project to Vercel with the two environment variables above.
2. Publish `firestore.rules` and `firestore.indexes.json` to the same Firebase project (the included `firebase.json` points to these files). The expiry query uses the composite `profiles(status, expiresAt)` index.
3. Redeploy after changing environment variables.
4. Confirm `/api/health`, `/api/public/content`, admin CMS, a test login-history record, a test appeal and the expiry sweep.

### Operational limits and caveats
- Login history begins after this version is deployed; it cannot reconstruct older sign-ins.
- The broadcast endpoint sends to at most 400 active users per request; larger audiences require paginated batching.
- The scheduled expiry job processes up to 400 earliest-expiring approved profiles per daily run. For a larger backlog, run the Admin expiry sweep repeatedly or increase the controlled batch size.
- Profile expiry only applies to profiles with an explicitly configured `expiresAt`. Existing profiles without this field do not expire automatically.
- The account appeal endpoint accepts authenticated, email-verified users. It does not restore access until an authorized admin approves the appeal.
- Full dependency install and production build could not be verified in this environment because project dependencies are not installed. TypeScript/TSX syntax transpilation and Node API syntax checks were run; Firebase/Vercel live integration still needs deployment testing.
