# Koroshina Store (`koroshina.me`)

**Koroshina by Dina Omar • Keep It Simple** — Arabic (RTL), mobile-first handmade crochet e-commerce store, interactive course booking (`Koroshina Classes`), and mobile-friendly Admin Dashboard.

> For service account setup instructions (Neon, Google OAuth, Cloudinary, Telegram), see [help.md](./help.md).

## Tech Stack
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS v4 + `lucide-react`
- **Font & Direction:** Cairo (`next/font/google`), `lang="ar"`, `dir="rtl"`
- **State (Phase 1 — UI/UX + Mock Data):** Zustand + `localStorage` with clean domain types & pricing/deposit engine ready for Phase 2 DB swap
- **Backend (Phase 2):** Neon PostgreSQL + Prisma, Auth.js (Google OAuth), dedicated Admin Auth, Cloudinary (public + `authenticated` receipts), Telegram Bot API, Arabic RTL PDF Invoices

## Local Development

```bash
npm install
npm run dev
```

- **Storefront:** `http://localhost:3000`
- **Admin Dashboard:** `http://localhost:3000/admin` (Login: `/admin/login`)

## Scripts
- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint check
