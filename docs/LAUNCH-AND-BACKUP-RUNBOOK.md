# Koroshina Store — Database Restore Runbook & Launch Checklist

## 1. Emergency Database Restore (Neon PostgreSQL)
1. **First line of defense:** Use Neon Console → **Branches → Restore** (Point-in-Time Restore).
2. **From Encrypted GitHub Backup (`koroshina-YYYY-MM-DD.dump.age`):**
   ```bash
   # 1. Decrypt using offline private key
   age -d -i koroshina-age-key.txt -o restore.dump koroshina-2026-12-28.dump.age

   # 2. Restore into a fresh Neon branch (never overwrite production directly)
   pg_restore --no-owner --no-acl --clean --if-exists -d "$NEW_BRANCH_DIRECT_URL" restore.dump

   # 3. Verify row counts
   psql "$NEW_BRANCH_DIRECT_URL" -c 'SELECT count(*) FROM "Order"; SELECT count(*) FROM "Product";'
   ```
3. Once verified, switch `DATABASE_URL` and `DIRECT_URL` in Vercel to the restored branch.

## 2. Pre-Launch Checklist (`koroshina.me`)
- [ ] Upgrade Vercel project to **Pro** (commercial use required before first real order) and set region to `fra1` (Frankfurt).
- [ ] Connect domain `koroshina.me` + `www.koroshina.me` redirect + HTTPS.
- [ ] In Google Cloud Console (`Koroshina Web` OAuth Client):
  - Add `https://koroshina.me` & `https://www.koroshina.me` to Authorized JS Origins.
  - Add `https://koroshina.me/api/auth/callback/google` & `https://www.koroshina.me/api/auth/callback/google` to Authorized Redirect URIs.
  - Publish OAuth Consent Screen from Testing → **In Production**.
- [ ] Set all production env vars in Vercel (including `NEXT_PUBLIC_SITE_URL=https://koroshina.me`).
- [ ] Change initial Admin password and remove `ADMIN_INITIAL_PASSWORD` from production env.
- [ ] Fill real InstaPay handle, Vodafone Cash number, WhatsApp number, shipping fees, and policy texts from `/admin`.
- [ ] Place 1 real end-to-end test order (verify Cloudinary authenticated receipt, Telegram alert, Arabic invoice, status flow) then delete test data.
- [ ] Submit `https://koroshina.me/sitemap.xml` in Google Search Console and verify GA4 & Meta Pixel IDs.
- [ ] Configure GitHub Secrets (`DIRECT_URL`, `AGE_PUBLIC_KEY`, `BACKUP_REPO_TOKEN`, `BACKUP_REPO`, `TELEGRAM_*`) and run a test `backup.yml` + `pg_restore` verification.
