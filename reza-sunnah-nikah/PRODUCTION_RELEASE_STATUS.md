# Production release status — 8 December 2026

## Status: NOT CLEARED FOR PUBLIC PRODUCTION

This codebase has deployment scaffolding and security controls, but a production release cannot be certified from this workspace. No live Supabase project, production domain, merchant account credentials, SMS provider, SMTP configuration, or Vercel project access was supplied. The package registry was unreachable here, so dependencies could not be installed and a real Next.js build could not be completed.

## Changes completed in this pass
- Added `/api/health` for required environment and Supabase connectivity/migration smoke checks.
- Added unlocked biodata details rendering to the profile page using the authenticated details API.
- Added GitHub Actions CI workflow for dependency installation, TypeScript checking and production build.
- Added `npm run check:env` and `npm run verify` release commands.
- Updated deployment and setup documentation with explicit release gates.

## Verified in this workspace
- ZIP archive integrity can be checked after packaging.
- Source files and SQL migration files are present.
- `tsc --noEmit` was attempted but cannot pass because project dependencies/types are not installed; the output is dominated by missing Next.js/React modules and JSX declarations. This is not a passing TypeScript check.
- `npm install` timed out; offline package-lock generation failed because required packages are not cached.

## Mandatory blockers before launch
1. Create and configure the real Supabase project; apply all migrations in order and verify every migration on staging.
2. Generate and commit `package-lock.json` in a network-enabled environment; run `npm ci`, `npm run check:env`, `npm run typecheck`, and `npm run build` successfully.
3. Configure production SMTP/email confirmation and verify signup, login, password reset and session revocation.
4. Complete legal review for Bangladesh matrimonial service operation, privacy notice, consent, retention, refunds and complaint handling.
5. Perform role-by-role RLS tests and penetration/security review on staging.
6. Complete production monitoring, alerting, backups and a tested restore drill.
7. If enabling online payments, integrate official merchant APIs and signed webhooks, then test success, failure, replay, duplicate, refund and reconciliation cases. Until then use manual finance verification only.
8. Complete missing product features explicitly documented in README: SMS OTP, automated subscription billing/renewal, image moderation/publication, personal WhatsApp consent relay, CAPTCHA/distributed rate limiting.
9. Deploy to Vercel Preview, run the full acceptance checklist, then deploy to Production and confirm `/api/health` returns HTTP 200.

Do not open public registration or accept money until all applicable blockers are signed off. A health endpoint returning 200 is not proof of security or business readiness.
