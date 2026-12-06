# SentriX: Phase 1 foundation (stages 1–2)

One Platform. Complete Security Visibility.

**Included:** Prisma schema (all 14 required models + AuthToken, RolePermission), Auth.js credentials login with lockout and rate limiting, server-side RBAC (`src/lib/permissions.ts`), tenant-scoped data layer (`src/lib/tenant.ts`), append-only audit helper, security headers, health endpoint, Docker/Coolify config, seed, and secure first-admin script.

**Not yet built (next stages):** dashboards, company registration/approval UI, customer/site/subscription/notification/audit/integration screens, invitations and password-reset flows, logo upload, MapLibre map, automated tests. Nothing here has been build-tested yet; run the steps below.

## Local setup
```bash
cp .env.example .env        # fill DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
npm install
npx prisma migrate dev --name init   # creates prisma/migrations (COMMIT this folder)
npm run db:seed                       # roles, plans, integration placeholders (SEED_DEMO=true adds demo data)
FIRST_ADMIN_EMAIL=you@x.com FIRST_ADMIN_PASSWORD='a-long-passphrase' npm run admin:create
npm run dev
```

## Make audit logs tamper-resistant (add to your init migration SQL)
```sql
CREATE OR REPLACE FUNCTION audit_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit logs are append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION audit_immutable();
```
(Company/user deletion sets audit FKs to NULL, which is an UPDATE. Use soft deletion for those, which the schema already does.)

## Deploy on Vultr + Coolify (sentrix.dspng.space)
1. **VPS:** Ubuntu 22.04/24.04 on Vultr (2 vCPU / 4 GB min). `ufw allow 22,80,443,8000/tcp`, then install Coolify: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`. Open `http://SERVER_IP:8000`, create the admin account immediately.
2. **DNS:** A record `sentrix.dspng.space` → server IP.
3. **Git:** push this folder to GitHub. In Coolify: Project → New Resource → Public/Private Repository (add a deploy key for private), Build Pack = **Dockerfile**, port **3000**.
4. **Database:** New Resource → PostgreSQL 16. Keep it private (do not enable public port). Copy its *internal* connection URL.
5. **Env vars** (app → Environment Variables): `DATABASE_URL` (internal URL), `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `AUTH_URL=https://sentrix.dspng.space`, `APP_URL=https://sentrix.dspng.space`, `UPLOAD_DIR=/app/uploads`.
6. **Storage:** add a persistent volume mounted at `/app/uploads`. Enable persistent storage on the Postgres resource.
7. **Domain/HTTPS:** set the app domain to `https://sentrix.dspng.space`; Coolify issues Let's Encrypt automatically.
8. **Deploy.** The container runs `prisma migrate deploy` on start (requires committed `prisma/migrations`).
9. **First admin:** in Coolify, open the app's Terminal and run `FIRST_ADMIN_EMAIL=... FIRST_ADMIN_PASSWORD='...' npx tsx scripts/create-admin.ts`. Never store the password in Coolify env permanently. Also run the seed once: `npx tsx prisma/seed.ts` (without SEED_DEMO in production).
10. **Test:** `https://sentrix.dspng.space/api/health` returns `{"status":"ok"}`; log in; confirm HTTP redirects to HTTPS.
11. **Backups:** Coolify → Postgres → Backups (scheduled, S3-compatible target recommended). Manual: `pg_dump -Fc -U sentrix sentrix > sentrix.dump`; restore: `pg_restore -c -d sentrix sentrix.dump`. Also snapshot the uploads volume. Test a restore before go-live.

## Assumptions
Rate limiting is in-memory (single container). JWT sessions (8h) with the user and company status re-checked from the DB every request, so suspension takes effect immediately. Payments are not integrated; `Subscription.externalPaymentRef` is reserved.
