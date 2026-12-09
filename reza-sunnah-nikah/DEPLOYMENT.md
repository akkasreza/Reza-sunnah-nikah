# Deployment guide — Reza Sunnah Nikah

## 1. Supabase setup
1. Create a Supabase project and save the Project URL and anon key.
2. In SQL Editor, run `0001_initial.sql`, `0002_completion.sql`, `0003_hardening.sql`, then `0004_production_hardening.sql` in order. Stop and fix any SQL error before proceeding.
3. Confirm the private `profile-private` bucket exists and remains private.
4. In Authentication → URL Configuration, set the production Site URL and exact redirect URLs.
5. Enable email confirmation and configure custom SMTP. Phone OTP is not implemented in this release.
6. Create your own account, then run the first-admin bootstrap SQL in README. Never expose a service-role key in browser code.
7. Test RLS with separate anonymous, member, profile-owner, moderator, finance, support and super-admin accounts.

## 2. Vercel setup
1. Import the repository into Vercel and select Next.js.
2. Add `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Add server-only secrets only if an implemented server integration requires them. Keep `SUPABASE_SERVICE_ROLE_KEY` out of `NEXT_PUBLIC_*` variables.
4. Deploy a Preview environment first. Apply migrations to a staging Supabase project and test there before Production.
5. Add the production domain to both Vercel and Supabase Auth redirect configuration.

## 3. Payment setup
- Current supported flow: member submits a manual recharge request; Finance Manager independently verifies it in the merchant dashboard; the finance panel then credits the wallet.
- A submitted transaction ID is not proof of payment. Do not approve before checking the merchant account.
- bKash, Nagad and Rocket online checkout/webhooks require merchant onboarding, official API documentation, server credentials, callback signing/verification and provider test transactions. They are intentionally disabled until those are available.

## 4. Launch acceptance checklist
- [ ] All four SQL migrations apply cleanly on an empty staging project
- [ ] Auth signup, email confirmation, login, logout and password reset are tested
- [ ] Under-18 biodata is rejected by API and database constraints
- [ ] Owner can submit/edit pending biodata; cannot self-approve or self-verify
- [ ] Public view contains no full date of birth, phone, exact address or private documents
- [ ] Unapproved/hidden profiles never appear in public search
- [ ] Private image upload and consent are tested; staff moderation and owner-controlled publication are completed before public photo display is enabled
- [ ] Wallet recharge amount/credits are package-derived server-side
- [ ] Duplicate transaction IDs are rejected case-insensitively
- [ ] Finance verification credits exactly once and writes one ledger entry
- [ ] Unlock tests cover insufficient balance, successful debit, duplicate unlock and concurrent requests
- [ ] Role tests confirm moderator cannot manage finance and finance cannot review profiles
- [ ] Account deletion request and data-retention procedure are legally reviewed
- [ ] Provider OTP/payment integrations are independently tested if enabled
- [ ] Security review, rate limiting, monitoring, backups and restore drill completed
- [ ] `npm run typecheck` and `npm run build` pass in CI with dependencies installed
- [ ] Desktop, tablet and Android mobile responsive tests completed

## 5. Automated checks and health endpoint
- Run `npm install`, then `npm run check:env`, `npm run typecheck`, and `npm run build`.
- Configure GitHub Actions; `.github/workflows/ci.yml` runs install, typecheck and build on pushes and pull requests. Do not enable production deployment until CI is green.
- After deployment, request `/api/health`; HTTP 200 confirms required public env variables and a basic Supabase table query. HTTP 503 means the service is not ready. This endpoint is a smoke check, not a full acceptance/security test.
- The workspace archive does not include real credentials, a package lockfile or a verified CI run. Pin dependencies and commit the generated lockfile from a network-enabled development environment before release.

## 6. Known external dependencies / launch blockers
SMS OTP, direct gateway checkout and webhook processing, automated subscription checkout/renewal, staff photo moderation/publication, owner-approved WhatsApp contact relay, distributed rate limiting/CAPTCHA, monitoring, backup automation and legal documents still require configuration or further implementation. This workspace had no live Supabase credentials, merchant accounts or reliable npm registry access, so it cannot truthfully claim successful live integration or production acceptance tests.
