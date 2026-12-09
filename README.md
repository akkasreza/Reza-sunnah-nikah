# Reza Sunnah Nikah

A Next.js App Router + TypeScript + Supabase application for an Islamic matrimonial service. This is a deployable application codebase, but **not yet a live production service**: it requires your own Supabase project, SMTP/OTP provider, payment merchant credentials, legal review and staging acceptance tests.

## Included
- Premium Bengali responsive homepage and public approved-profile search
- Supabase email/password authentication and age-gated biodata submission
- Multi-step biodata wizard; pending moderation before publication
- Narrow public profile projection; private biodata sections gated by unlock
- Favourites, estimated preference matching and profile reporting
- Wallet balance and immutable credit/debit ledger
- Manual recharge request workflow; package values are resolved server-side in PostgreSQL
- Atomic profile unlock with wallet row lock, duplicate-unlock protection and no double debit
- Finance review workflow, duplicate transaction ID protection and audit logging
- Subscription plan catalogue (activation remains staff-side until provider billing exists)
- Admin moderation, payment review, support ticket handling, user list and unlock pricing settings
- Notification centre, profile visibility control and account deletion request workflow
- Supabase RLS, private Storage bucket, server-side role checks and security headers
- Sitemap, robots, metadata and Vercel deployment files

## Setup
1. Create a Supabase project.
2. Run every SQL file in `supabase/migrations/` in numeric order: `0001_initial.sql` through `0004_production_hardening.sql`.
3. Copy `.env.example` to `.env.local` and set the Supabase URL and anon key. Do not expose the service-role key in client code.
4. Configure Supabase Auth email confirmation, SMTP, site URL and redirect URLs.
5. Install dependencies with `npm install`; run `npm run typecheck` and `npm run build` in an environment with registry access.
6. Create an account, then promote it to the first Super Admin using the SQL below.

```sql
insert into public.user_roles(user_id, role)
select id, 'super_admin'::public.app_role from auth.users where email='YOUR_ADMIN_EMAIL'
on conflict do nothing;
```

## Routes
- `/` home, `/search`, `/profile/[id]`
- `/register`, `/login`, `/dashboard`, `/biodata/new`
- `/favourites`, `/matches`, `/wallet`, `/membership`, `/notifications`, `/privacy`, `/support`
- `/admin`, `/admin/payments`, `/admin/tickets`, `/admin/users`, `/admin/settings`
- `/guidance`

## Payments and wallet safety
- Recharge request creation runs through `create_recharge_request`; the client cannot choose amount or credits.
- Manual recharge requests remain pending until finance staff independently checks the merchant transaction in their merchant app/dashboard.
- Finance verification credits the wallet in a single database transaction. The same payment cannot credit twice; transaction IDs are unique case-insensitively.
- `unlock_profile` performs balance check, debit, unlock row and immutable ledger insert atomically.
- bKash, Nagad and Rocket **online checkout/webhooks are not integrated** because merchant credentials and provider-specific signed callback specifications were not supplied. No browser redirect or user-entered transaction ID is treated as automatic payment success.

## Explicit external integrations still required
1. SMS OTP: current authentication uses Supabase email/password and optional email confirmation; mobile OTP requires an SMS provider and server-side verification.
2. Online bKash/Nagad/Rocket gateway checkout, signed webhooks, idempotency event handling and refund reconciliation.
3. Automated subscription checkout/renewal and customer self-service plan activation.
4. Profile image upload/review/publication workflow. Private Storage upload is implemented with MIME/size validation and explicit consent; public display is deliberately not enabled until staff image moderation and owner-controlled publication are implemented end-to-end.
5. WhatsApp personal contact relay. The app does not disclose a member's personal phone; only an optional central support WhatsApp link is available.
6. Production rate limiting/CAPTCHA, monitoring, backup/restore drills, privacy policy, terms, consent withdrawal and jurisdiction-specific legal review.

## Security notes
- Public search uses `profiles_public`, a deliberately limited projection. Full birth date, account phone, exact address and private documents are not exposed through it.
- Profile owners cannot set their own approval or verification state. Review actions use privileged database functions and audit logs.
- Payment amounts/credits are loaded from active recharge packages inside PostgreSQL, not trusted from browser input.
- Wallet and audit ledgers are not client-writable. Sensitive profile sections require owner access, staff review permission or a recorded unlock.
- Account deletion is a request workflow, not instant hard deletion; financial and legal retention obligations must be reviewed before processing.

## Production-readiness additions in this workspace
- `/api/health` performs a non-secret environment and Supabase connectivity/migration smoke check; it returns HTTP 503 when the database is unavailable.
- `/profile/[id]` now loads unlocked education, religious, family and preference sections from the authenticated private-details API.
- GitHub Actions CI runs dependency installation, TypeScript checking and a production build on pushes and pull requests.
- `npm run check:env` rejects missing/placeholder public deployment variables; `npm run verify` runs the environment gate, typecheck and production build.

## Testing and release gate
This workspace did not have access to a live Supabase project, merchant credentials or a working npm registry connection. The CI workflow is configured to run in GitHub where package registry access is available, but it has not run from this workspace. Therefore remote DB integration, OTP, gateway callbacks, full TypeScript/build tests and security penetration tests have **not** been represented as passed. Apply migrations to a staging Supabase project and run the checklist in `DEPLOYMENT.md` before opening registrations publicly.
