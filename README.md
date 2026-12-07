# SentriX — Phase 1 Central Management Platform

One Platform. Complete Security Visibility.

A Next.js 14 (App Router) modular monolith — TypeScript, Tailwind CSS, Prisma + PostgreSQL and
Auth.js — for managing security companies, their customers and sites.

## What's included (Phase 1)

- **Auth**: Auth.js v5 credentials login with account lockout (5 failures → 15 min) and an
  in-memory sliding-window rate limiter. JWT sessions (8h); user and company status are re-checked
  from the database on every request, so a suspension takes effect immediately.
- **RBAC**: server-side role/permission matrix (`src/lib/permissions.ts`) enforced by
  `requirePermission` / `requireTenant` on every server action, route handler and protected page.
- **Tenant isolation**: all tenant-owned queries go through `scoped(actor)` / `portalScoped(actor)`
  and `companyId` is always taken from the server-resolved actor — never from a request body, URL
  or form field.
- **Public company registration** → creates a `PENDING` company + its first `COMPANY_ADMIN`
  (invited state) and notifies platform admins.
- **Invitations & password reset**: hashed, single-use, expiring `AuthToken`s (invite 7 days,
  reset 1 hour), a set-password page and an SMTP email abstraction (console fallback when SMTP is
  not configured).
- **Platform admin area** (`/admin`): dashboard stats, company list with approve / suspend /
  activate (confirmation dialogs, audit + notifications), subscription plan editor, users list,
  read-only filterable + paginated audit log viewer, system announcements and platform settings.
- **Company workspace** (`/app`): dashboard, company profile edit + logo upload, user management
  (invite, assign role, suspend, activate), customer CRUD with assigned portal users, site CRUD with
  search + filters and a MapLibre/OpenStreetMap map, subscription view with history and limit
  enforcement, integration directory cards, notifications, company settings and a company audit log
  (COMPANY_ADMIN only).
- **Customer portal** (`/portal`): dashboard with assigned sites, shared reports and incidents,
  notifications, service info, company profile and editing your own contact details only. Customers
  only ever see records explicitly shared with their own customer account.
- **Integration adapters** (`src/modules/integrations`): an `IntegrationAdapter` interface
  (`testConnection`, `getStatus`) plus a registry and stubs for `frigate`, `traccar`, `drones`,
  `guard-patrol` and `external-api`. Placeholders only — they never report as "Connected".
- **Secure logo upload**: PNG / JPEG / WebP only, 2 MB limit, magic-byte check, random UUID
  filenames under `UPLOAD_DIR`, served through an authenticated route handler
  (`/api/files/[...path]`).
- **Audit logging**: append-only helper plus a database trigger (in the init migration) that blocks
  `UPDATE` and `DELETE` on the `AuditLog` table.
- Demo records are flagged `isDemo` and rendered with a visible **DEMO** badge.

### Coming soon (labelled in the UI)

External integrations (frigate, traccar, drones, guard-patrol, external-api), in-app notification
preferences and subscription self-service upgrades. No payment gateway is included. There are no
dead buttons — anything not implemented is labelled "Coming soon". Reports, incidents and the
integration directory are gated by the modules included in a company's active plan.

## Tech stack

Next.js 14 · TypeScript (strict) · Tailwind CSS · Prisma 5 · PostgreSQL 16 · Auth.js v5 ·
zod · bcryptjs · nodemailer · MapLibre GL · Vitest. A small shadcn-style component kit is included
in `src/components/ui` (button, input, dialog, table, toast, badge, skeleton, …).

## Local setup

```bash
cp .env.example .env          # fill DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
npm install
npx prisma migrate dev       # applies prisma/migrations (COMMIT this folder)
npm run db:seed              # roles, plans, integration placeholders (SEED_DEMO=true adds demo data)
FIRST_ADMIN_EMAIL=you@example.com FIRST_ADMIN_PASSWORD='a-long-passphrase' npm run admin:create
npm run dev
```

## Tests

Vitest runs against a **real Postgres**. Point `TEST_DATABASE_URL` at a throwaway database (it is
truncated between tests); the suite applies migrations and seeds reference data once before running.

```bash
createdb sentrix_test        # or: CREATE DATABASE sentrix_test;
TEST_DATABASE_URL="postgresql://user:pass@127.0.0.1:5432/sentrix_test?schema=public" npm test
```

Coverage: registration, login / lockout, company approval, the invitation + password-reset flow,
role permissions vs protected actions, customer & site CRUD, subscription limits, report and incident
creation + customer sharing, plan module gating, customer-portal isolation, audit-log append-only
(UPDATE/DELETE fail) and **tenant isolation** (Company A can never read or mutate Company B's
customer, site, user, notification, report or incident through any action or route).

## Audit-log immutability

The init migration already installs the trigger that makes `AuditLog` append-only:

```sql
CREATE OR REPLACE FUNCTION audit_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit logs are append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION audit_immutable();
```

(Company/user deletion nulls audit FKs, which is an `UPDATE`; the schema uses soft deletion for
those.)

## Deploy on Vultr + Coolify (sentrix.dspng.space)

### 1. VPS and Coolify

1. Create an Ubuntu 22.04/24.04 Vultr instance (2 vCPU / 4 GB minimum).
2. On the server: `ufw allow 22,80,443,8000/tcp`, then install Coolify:
   `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`.
3. Open `http://SERVER_IP:8000` and create the Coolify admin account immediately.

### 2. DNS

Add an **A record** `sentrix.dspng.space` → your server IP (in your DNS provider for `dspng.space`).
Wait for it to propagate before enabling HTTPS in Coolify.

### 3. Application resource (GitHub → Coolify)

1. In Coolify: **Project → New Resource → Public/Private Repository**, choose this GitHub repo and
   branch `main`. (For a private repo, add the shown deploy key to GitHub.)
2. **Build Pack = Dockerfile**, **Port = 3000**, base directory `/`.
3. The container runs `npx prisma migrate deploy && node server.js` on start, so committed
   `prisma/migrations` are applied automatically on every deploy.

### 4. PostgreSQL resource

1. **New Resource → PostgreSQL 16**. Do **not** enable a public port (keep it private).
2. Copy its **internal** connection URL — this is your `DATABASE_URL`.
3. Enable persistent storage for the database resource.

### 5. Environment variables (app → Environment Variables)

| Key | Value |
| --- | --- |
| `DATABASE_URL` | the internal Postgres URL from step 4 |
| `AUTH_SECRET` | `openssl rand -base64 32` (generate your own) |
| `AUTH_TRUST_HOST` | `true` |
| `AUTH_URL` | `https://sentrix.dspng.space` |
| `APP_URL` | `https://sentrix.dspng.space` |
| `UPLOAD_DIR` | `/app/uploads` |
| `SMTP_HOST` | your SMTP host (optional — see below) |
| `SMTP_PORT` | e.g. `587` |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `MAIL_FROM` | e.g. `SentriX <no-reply@sentrix.dspng.space>` |

If the SMTP variables are omitted, outgoing email is logged to the container console instead of
being sent — useful while staging.

### 6. Persistent storage for uploads

Add a **persistent volume mounted at `/app/uploads`** to the app resource. Without it, uploaded
logos are lost on redeploy.

### 7. Auto-deploy on push

In the resource's **Webhooks** tab, copy the **GitHub webhook URL** and add it to the repo
(Settings → Webhooks) with content type `application/json`, the push event. Coolify then redeploys
`main` on every push. (Alternatively, connect the GitHub App in Coolify for automatic deploys.)

### 8. Domain + HTTPS

Set the app resource's **Domain** to `https://sentrix.dspng.space` and enable HTTPS — Coolify
provisions a Let's Encrypt certificate automatically once DNS resolves.

### 9. Run the seed and create the first admin (once)

Open the app resource's **Terminal** in Coolify and run:

```bash
npx tsx prisma/seed.ts
FIRST_ADMIN_EMAIL=you@example.com FIRST_ADMIN_NAME='Platform Admin' FIRST_ADMIN_PASSWORD='a-long-passphrase' npx tsx scripts/create-admin.ts
```

Do **not** store `FIRST_ADMIN_PASSWORD` in the permanent environment variables. The script refuses
to run if a platform admin already exists. Run the seed **without** `SEED_DEMO` in production.

### 10. Smoke test

`https://sentrix.dspng.space/api/health` → `{"status":"ok"}`. Then log in at `/login`, register a
test company, approve it from `/admin`, and confirm the site map renders.

### 11. Backup and restore

Coolify → PostgreSQL resource → **Backups** (schedule them to an S3-compatible target). Manual:

```bash
# Backup
pg_dump -Fc -U sentrix sentrix > sentrix-$(date +%F).dump
# Restore (destructive)
pg_restore -c --no-owner -d sentrix sentrix-2026-01-01.dump
# Uploads volume backup
tar czf uploads-$(date +%F).tgz -C /app uploads
```

Back up the uploads volume too, and test a restore before go-live.

## Assumptions

Rate limiting is in-memory (fine for a single container; move to Redis if you scale horizontally).
Payments are not integrated; `Subscription.externalPaymentRef` is reserved for a future gateway.
