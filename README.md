# KALID MARKETPLACE — Complete Production Source Code

**KALID MARKETPLACE** is a full-stack, deployment-ready Social Media & Digital Asset Escrow Marketplace built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Auth, PostgreSQL, Realtime, RLS, Atomic Financial RPCs)**, and **Google Gemini AI** (with Amharic & English bilingual support).

---

## Key Features Included

1. **Social Media Marketplace & Homepage**: Browse, filter, and purchase verified TikTok, YouTube, Instagram, Telegram, Facebook, X, and Snapchat accounts.
2. **Atomic Escrow & Wallet System**:
   - Buyers deposit ETB via Telebirr, CBE, Chapa, or Bank Transfer.
   - `create_escrow_order` RPC atomically locks funds in `escrow_balance` and marks the listing sold.
   - `release_escrow_order` RPC releases net payout to the seller upon buyer confirmation or Super Admin dispute resolution.
3. **Real-Time Buyer-Seller Chat**: Powered by Supabase Realtime (`postgres_changes`) with live system escrow notices.
4. **Complete Super Admin Control Center (`/admin`)**:
   - Live surveillance of **all** platform conversations.
   - **Admin Chat Intervention**: Inject official moderator messages directly into any trade room.
   - **Dispute Management + Gemini AI Summarizer**: Automatically summarizes chat logs and recommends fair resolutions.
   - **Financial Approvals**: Approve or reject pending deposits and withdrawals via `admin_process_transaction`.
   - **RBAC User & Role Management**: Assign `user`, `seller`, `moderator`, `admin`, and `super_admin` roles.
   - **Immutable Audit Logs**: Tracks all privileged administrative and financial actions.
5. **Google Gemini AI Integration (`/api/ai`)**:
   - Bilingual AI Customer Support & Help Center (**English & Amharic / አማርኛ**).
   - AI-powered listing description generator for sellers.
   - AI natural-language smart search & filter assistant.
   - AI dispute case summarizer for Super Admins.
   - Strictly server-side (`GEMINI_API_KEY` is never exposed to the browser).

---

## 1. Installation Instructions

```bash
# 1. Unzip and enter the project directory
unzip KALID_MARKETPLACE_COMPLETE.zip
cd kalid-marketplace

# 2. Install dependencies
npm install
```

---

## 2. Supabase Configuration (Non-Destructive)

This project connects to your existing Supabase project safely without destroying existing data.

1. Open your **Supabase Dashboard -> SQL Editor**.
2. Copy the contents of `supabase/migrations/20260101000000_kalid_marketplace_schema.sql` and run it.
   - Uses `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, and `ON CONFLICT DO NOTHING` so existing records remain intact.
   - Configures Row Level Security (RLS), Realtime publications, and atomic financial RPCs.
3. Promote your own user account to `super_admin` in SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'super_admin', is_verified = true
   WHERE email = 'your-admin-email@example.com';
   ```
4. Copy your API credentials from **Supabase Dashboard -> Project Settings -> API**.

---

## 3. Gemini AI & Environment Configuration

1. Obtain a Gemini API key from [Google AI Studio](https://aistudio.google.com/).
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Fill in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
   GEMINI_API_KEY=YOUR_GOOGLE_GEMINI_API_KEY
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_DEFAULT_CURRENCY=ETB
   ```
   > **Security Note:** Never prefix `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` with `NEXT_PUBLIC_`.

---

## 4. Build & Local Development

```bash
# Run development server
npm run dev

# Verify production build
npm run build
npm start
```

---

## 5. Production Deployment (Vercel / Railway / Docker)

1. Push the `kalid-marketplace` folder to a private GitHub repository.
2. Import the repository into **Vercel** (or Railway / Render / DigitalOcean App Platform).
3. Add all environment variables from `.env.example` in your hosting provider's dashboard.
4. Click **Deploy**. Next.js App Router will automatically deploy both the frontend UI and the secure server-side API routes (`/api/ai` and `/api/admin/action`).
