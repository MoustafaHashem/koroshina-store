# Koroshina Store (`koroshina.me`)

**Koroshina by Dina Omar • Keep It Simple** — Arabic (RTL), mobile-first handmade crochet e-commerce store, interactive course booking (`Koroshina Classes`), and mobile-friendly Admin Dashboard.

> For service account setup instructions (Neon, Google OAuth, Cloudinary, Telegram), see [help.md](./help.md).
> For emergency DB restore and pre-launch steps, see [docs/LAUNCH-AND-BACKUP-RUNBOOK.md](./docs/LAUNCH-AND-BACKUP-RUNBOOK.md).

## Tech Stack
- **Framework:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + `lucide-react`
- **Font & Direction:** Cairo (`next/font/google`), `lang="ar"`, `dir="rtl"`
- **Database:** Neon PostgreSQL + Prisma ORM (with SQL `CHECK` constraints, `NULLS NOT DISTINCT` unique indexes, and 1001+ sequences)
- **Auth:** Auth.js v5 (Google OAuth for customers; Guest checkout supported) + separate Admin Auth (`/admin/login`, lockout after 5 failed attempts, `mustChangePassword` enforcement)
- **Media & Receipts:** Cloudinary (public for products; `authenticated` + magic-byte validation for payment receipts & pending review images, served to Admin via 5-minute `private_download_url`)
- **Notifications & Invoices:** Telegram Bot API, Chromium-rendered Arabic RTL PDF invoices (`/api/admin/invoices/[orderId]`) + print fallback, Excel (`.xlsx`) & UTF-8 BOM CSV export
- **Testing & Backups:** Vitest unit test suite, CI workflow, and daily `age`-encrypted PostgreSQL backups with weekly `pg_restore` verification

## Local Development

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

- **Storefront:** `http://localhost:3000`
- **Admin Dashboard:** `http://localhost:3000/admin` (Login: `/admin/login`)

## Scripts
- `npm run dev` — Start development server
- `npm run build` — Production build (`prisma generate && next build`)
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint check
- `npm test` — Run Vitest unit tests
- `npm run db:push` — Push Prisma schema to Neon
- `npm run db:constraints` — Apply PostgreSQL `CHECK` constraints, partial unique indexes, and 1001+ sequences
- `npm run db:seed` — Seed initial categories, presets, 27 governorates, pages, course, and Admin account (no fake products/reviews)
