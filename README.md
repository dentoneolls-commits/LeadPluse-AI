# VeloLead

B2B lead enrichment, decision-maker discovery, and multi-channel cold outreach studio (cold email sequences, LinkedIn connection notes/DMs, and WhatsApp scripts) built with React, Vite, Tailwind CSS, Express, Gemini AI, optional Supabase Auth/Database, and PayPal Checkout.

All personal information, API keys, payment credentials, and domain URLs have been stripped from this repository. Follow the steps below to configure your own instance.

---

## 1. Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template and create your local `.env` file (ignored by Git):
   ```bash
   cp .env.example .env
   ```
3. Fill in the environment variables described below, then start the development server:
   ```bash
   npm run dev
   ```
4. For production builds:
   ```bash
   npm run build
   npm start
   ```

---

## 2. Configure Your Gemini API Key (Required)

VeloLead uses the server-side Express routes (`/api/leads/find`, `/api/leads/enrich`, and `/api/leads/pitches`) to call the Gemini API so your key is never exposed to the browser.

1. Create a Gemini API key in Google AI Studio or Google Cloud Console.
2. Add it to your `.env` (or your hosting provider's environment variable settings):
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   ```

---

## 3. Configure PayPal Checkout (Required for Pro Plan Upgrades)

VeloLead renders both the standard PayPal button and the Debit/Credit Card guest checkout button using your PayPal Business app credentials.

1. Sign in to the [PayPal Developer Dashboard](https://developer.paypal.com/).
2. Create or select a REST API app under **Apps & Credentials** (choose **Sandbox** for testing or **Live** for real payments).
3. Copy your **Client ID** and **Client Secret**.
4. Add them to your `.env` / hosting environment variables:
   ```env
   # Browser SDK Client ID
   VITE_PAYPAL_CLIENT_ID="your_paypal_client_id"

   # Server-side REST verification credentials (keep secret)
   PAYPAL_CLIENT_ID="your_paypal_client_id"
   PAYPAL_CLIENT_SECRET="your_paypal_client_secret"

   # Use https://api-m.sandbox.paypal.com for Sandbox testing,
   # or https://api-m.paypal.com for Live payments
   PAYPAL_API_BASE="https://api-m.paypal.com"
   ```

> **Note:** Until `VITE_PAYPAL_CLIENT_ID` is set, the billing screen displays a setup reminder instead of loading the PayPal SDK.

---

## 4. Configure Supabase (Optional — Accounts & Cloud Persistence)

If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are left blank, the app continues to work smoothly using local browser trial storage (`localStorage`). To enable real multi-device user accounts and database persistence:

1. Create a project at [Supabase](https://supabase.com/).
2. In **Project Settings → API**, copy your **Project URL** and **Anon / Publishable Key**.
3. Set them in `.env`:
   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_ANON_KEY="your_supabase_anon_key"
   ```
4. Create the corresponding tables in Supabase SQL Editor (`profiles`, `enriched_leads`, `offer_profiles`, `payments`, and `seo_settings`) with Row Level Security (RLS) policies scoped to `auth.uid()`.

---

## 5. Update Domain, Contact & SEO Placeholders

Before deploying to your own domain, update these variables in `.env` (or your host's dashboard):

```env
APP_URL="https://yourdomain.com"
VITE_APP_URL="https://yourdomain.com"
VITE_SUPPORT_EMAIL="support@yourdomain.com"
VITE_ADMIN_EMAIL="admin@yourdomain.com"
VITE_GOOGLE_SITE_VERIFICATION="your_google_search_console_token"
```

Also update the static placeholder URLs and verification tag in:
- `index.html` (`<meta name="google-site-verification">`, canonical URL, `og:url`, and JSON-LD `url`)
- `public/sitemap.xml`
- `public/robots.txt`

You can also configure your verification code and export an updated `sitemap.xml` from inside the app's **Admin Panel** tab once signed in with the email set in `VITE_ADMIN_EMAIL`.

---

## 6. Deployment Notes

- Never commit `.env` files to source control.
- On Vercel, Netlify, Railway, or Render, add all keys from `.env.example` inside the platform's Environment Variables panel.
- Make sure `PAYPAL_CLIENT_SECRET` and `GEMINI_API_KEY` are kept strictly server-side (never prefixed with `VITE_`).
- If deploying to a static host + separate API host, point `/api/*` requests to your Node/Express server running `server.ts`.
