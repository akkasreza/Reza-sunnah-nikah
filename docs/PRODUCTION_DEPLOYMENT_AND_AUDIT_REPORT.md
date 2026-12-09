# Reza Sunnah Nikah — Production Audit, Setup & Deployment Guide

## 1. Summary of Applied Production Fixes
1. **Frontend/Backend Firestore DB Alignment (Critical Fix):** Both `src/lib/firebase.ts` and `api/_lib/firebase-admin.js` now support `VITE_FIREBASE_DATABASE_ID` / `FIREBASE_DATABASE_ID` (defaulting to `(default)` for Firebase Spark Free Plan), preventing database mismatch between client reads and Vercel Serverless API writes.
2. **Firebase App Check:** `src/lib/firebase.ts` initializes `ReCaptchaV3Provider` automatically when `VITE_RECAPTCHA_SITE_KEY` is configured.
3. **Server-Side Rate Limiting:** Added sliding-window per-user rate limiting in `api/_lib/firebase-admin.js` and applied it to `api/marriage-proposals.js`, `api/account/appeals.js`, and `api/auth/login-history.js`.
4. **Phase 1 Intelligence Upgrades (`api/admin/intelligence.js`):**
   - Added `duplicate_profiles` detection (by multiple profiles per user and matching name+district+DOB).
   - Added `guardianConsent` and `verificationStatus` tracking in guardian management.
   - Added `suspensionReason` and immutable `suspension_history` audit trail whenever a user is suspended or reactivated.
5. **Phase 2 Financial Intelligence Upgrades (`api/admin/finance.js`, `src/services/financeApi.ts`, `AdminDashboard.tsx`):**
   - Added `reject_refund` server-side transaction with audit log and user notification.
   - Added `newSubscriptions30Days` and `packagePerformance` (count, activeCount, approved revenue per plan) in finance analytics and dashboard UI.
6. **Phase 3 Complete Management Upgrades (`api/admin/management.js`, `api/admin/operations.js`, `api/cron/profile-expiry.js`, `api/public/content.js`, `AdminManagementPanel.tsx`):**
   - Added **Homepage CMS Dynamic Sections** (`homepage_sections` collection + public rendering on `HomePage.tsx`).
   - Added **DELETE** support with audit logging for `homepage_banners`, `homepage_sections`, `faqs`, and `islamic_guidance`.
   - Added **Scheduled Maintenance** (`scheduledStartAt` / `scheduledEndAt`) evaluated on `/api/public/content`.
   - Added **Profile Renewal** (`renew_profile`) + **Expiry/Renewal Notifications** + **Auto-expiry of `featured_profiles`** in both manual sweep and daily Vercel Cron (`/api/cron/profile-expiry`).
   - Added **Paginated Batch Broadcast** (`startAfter` cursor batches of 400 writes) for `notifications` to respect Firestore's 500-write batch limit.
   - Added **Islamic Guidance Authenticity Gate:** Articles cannot be published (`isPublished: true`) until `verificationStatus === 'verified'`; added `isFeatured`, `seoTitle`, and `seoDescription` fields.
7. **Firestore Security Rules & Composite Indexes:**
   - Added rules for `homepage_sections` and `suspension_history` in `firestore.rules` (maintaining Default Deny).
   - Expanded `firestore.indexes.json` with composite indexes for `profiles`, `marriage_proposals`, `payments`, `wallet_transactions`, `subscriptions`, `notifications`, and `profile_appeals`.

---

## 2. Firebase Setup Guide (Spark Free Plan — Zero Unexpected Billing)
1. Create a Firebase project at https://console.firebase.google.com on the **Spark (Free)** plan.
2. Enable **Authentication** → Sign-in method → **Google** (and Email/Password if desired). Add your Vercel domain to Authorized Domains.
3. Enable **Cloud Firestore** → Create database in **Production mode** using the `(default)` database ID.
4. Deploy Rules & Indexes from your local terminal:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use <YOUR_FIREBASE_PROJECT_ID>
   firebase deploy --only firestore:rules,firestore:indexes
   ```
5. Generate a Service Account key: Firebase Console → Project Settings → Service Accounts → **Generate new private key**. Minify the JSON into a single line for Vercel's `FIREBASE_SERVICE_ACCOUNT_JSON` secret.
6. (Recommended) Enable **Firebase App Check** → Register your web app with reCAPTCHA v3 and place the Site Key in `VITE_RECAPTCHA_SITE_KEY`.

---

## 3. Vercel Deployment Guide (Hobby Free Plan)
1. Push the project repository to GitHub (confirm `.env` and service account JSON are NOT committed).
2. Import the repository in Vercel (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
3. Configure all Environment Variables listed in `.env.example` inside **Vercel → Project Settings → Environment Variables**.
4. Verify `vercel.json` Cron schedule (`0 0 * * *` daily at 00:00 UTC) — compatible with Vercel Hobby Free Plan (which allows daily cron jobs).
5. Deploy and verify `GET https://<your-domain>/api/health` returns `{ "ok": true }`.

---

## 4. Admin User Setup Guide
1. Set `BOOTSTRAP_SUPER_ADMIN_EMAILS` in Vercel to your verified Google email (e.g., `akkasreza01@gmail.com`).
2. Sign in on the live site with that verified Google account.
3. Navigate to the **Admin Panel**; your account is automatically recognized as `super_admin`.
4. To add additional staff (`admin`, `moderator`, `finance_manager`, `support_staff`):
   - First assign their role via Admin Panel → Staff Role Assignment (`user_roles/{uid}`).
   - Optionally customize granular module permissions in **Phase 3 → Custom Staff Permissions** (`staff_permissions/{uid}`). Only `super_admin` can assign custom permissions.

---

## 5. Firestore Collections Reference
| Collection | Purpose | Client Write Policy |
| :--- | :--- | :--- |
| `users` | Member accounts & `isActive` status | Self create/limited update; suspension via server API |
| `profiles` + `/private/details` | Public biodata + protected guardian/NID details | Owner/Admin with strict rules; private contact locked |
| `verification_cases` | Identity verification requests & notes | Server API (`api/admin/intelligence.js`) |
| `marriage_proposals` | Member proposals & status tracking | Server API (`api/marriage-proposals.js`, `intelligence.js`) |
| `guardian_records` | Guardian verification & consent tracking | Server API (`super_admin`/`admin` only) |
| `profile_correction_requests` | Biodata correction requests & atomic apply | Server API (`intelligence.js`) |
| `featured_profiles` | Featured listings with start/end expiry | Server API + Cron auto-expiry |
| `wallets`, `wallet_transactions` | Server-side credit balance & immutable ledger | Client write denied; server transactions only |
| `payments`, `refunds`, `finance_operations` | Manual/gateway payments, refunds & idempotency | Server API (`api/admin/finance.js`) |
| `subscriptions`, `subscription_plans`, `recharge_packages` | Active plans & packages | Server/Admin managed |
| `user_roles`, `staff_permissions` | RBAC roles & custom permissions | `super_admin` only |
| `login_history`, `admin_audit_logs`, `suspension_history` | Security & compliance trails | Immutable server-written logs |
| `homepage_banners`, `homepage_sections`, `faqs`, `islamic_guidance` | Public CMS & verified Islamic guidance | Server API (`api/admin/management.js`) |
| `notifications`, `profile_appeals`, `support_tickets`, `website_settings` | Messaging, appeals, support & maintenance | Strict owner/staff/server rules |

---

## 6. Testing & Known Limitations Report (Honest Verification Status)
- **Automated Static Validation Performed:** All modified JSON files (`package.json`, `firestore.indexes.json`, `vercel.json`, `firebase.json`) were parsed and validated; all modified JS/TS/TSX files were checked for clean patch application.
- **Not Executed in Sandbox:** Because `node`, `npm`, `tsc`, `vite`, and `firebase-tools` are not installed in the generation sandbox, **`npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), and Firebase Emulator tests were NOT executed here.** Run the following locally before production launch:
  ```bash
  npm install
  npm run lint
  npm run build
  ```
- **In-Memory Rate Limiting:** `checkRateLimit()` runs per serverless instance (zero extra Firestore writes on Spark Free Plan). For strict global rate limiting across regions at high scale, upgrade to Redis/Upstash later.
- **Payment Gateways:** Automated bKash/Nagad/SSLCommerz gateway credentials are blank by default; payments safely route through Admin-Verified Manual TrxID verification until merchant credentials are configured server-side.
