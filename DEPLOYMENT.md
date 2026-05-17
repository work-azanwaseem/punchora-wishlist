# Deployment Guide

## Why Vercel?

This app uses Vercel because:
- **Zero-config Next.js support** — API routes become serverless functions automatically
- **Automatic HTTPS** — required for Shopify OAuth redirect URLs
- **Environment variable management** — easy to set via dashboard or CLI
- **Global edge network** — low latency for merchants worldwide
- **Free tier** — sufficient for most custom app workloads

Supabase's pgbouncer connection pooler handles the stateless serverless connection pattern cleanly.

---

## Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/your-username/na-wishlist.git
git push -u origin main
```

---

## Step 2: Deploy to Vercel

### Option A: Vercel CLI

```bash
npm i -g vercel
vercel
```

Follow the prompts. Vercel will detect Next.js automatically.

### Option B: Vercel Dashboard

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Leave all build settings as default (Vercel auto-detects Next.js)
4. Click **Deploy**

---

## Step 3: Set Environment Variables

In the Vercel dashboard → Project → Settings → Environment Variables, add:

| Name                 | Value                                                      | Environments         |
|----------------------|------------------------------------------------------------|----------------------|
| `SHOPIFY_API_KEY`    | Your API key from Partners Dashboard                       | Production, Preview  |
| `SHOPIFY_API_SECRET` | Your API secret from Partners Dashboard                    | Production, Preview  |
| `SCOPES`             | `read_customers,write_customers`                           | Production, Preview  |
| `HOST`               | `https://your-app.vercel.app` (your Vercel deployment URL) | Production           |
| `DATABASE_URL`       | Supabase pooled connection string (port 6543)              | Production, Preview  |
| `DIRECT_URL`         | Supabase direct connection string (port 5432)              | Production, Preview  |

> **Important:** For preview deployments, set `HOST` to the preview URL or use Vercel's `VERCEL_URL` env var.

### Using Vercel CLI

```bash
vercel env add SHOPIFY_API_KEY
vercel env add SHOPIFY_API_SECRET
vercel env add SCOPES
vercel env add HOST
vercel env add DATABASE_URL
vercel env add DIRECT_URL
```

---

## Step 4: Run Database Migration

After deploying, run the Prisma migration against your Supabase database:

```bash
# From your local machine (uses DIRECT_URL from .env.local)
npx prisma db push
```

This creates the `shops` table. You only need to run this once (or when the schema changes).

---

## Step 5: Configure Shopify Partners Dashboard

1. Go to [partners.shopify.com](https://partners.shopify.com) → Apps → your app
2. Update **App URL**: `https://your-app.vercel.app`
3. Under **Allowed redirection URL(s)**, add: `https://your-app.vercel.app/api/auth/callback`
4. Save

---

## Step 6: Install the App on Your Dev Store

Visit this URL in your browser (replace values):

```
https://your-app.vercel.app/api/auth?shop=your-dev-store.myshopify.com
```

You'll be redirected to Shopify's OAuth consent screen. After approval, you'll be redirected back and the shop record will be saved to Supabase.

---

## Verifying the Deployment

### Check the app is running
Visit `https://your-app.vercel.app` — you should see the status page.

### Check the database
In Supabase → Table Editor → `shops`, you should see a row with your shop domain and access token after completing OAuth.

### Test the wishlist endpoint
```bash
curl -X POST "https://your-app.vercel.app/api/wishlist?shop=your-store.myshopify.com" \
  -H "Content-Type: application/json" \
  -d '{"customerId":"1234567890","wishlist":[{"productId":"gid://shopify/Product/1"}]}'
```

---

## Updating the App

Push to your GitHub repo — Vercel automatically redeploys on every push to `main`.

If you change `prisma/schema.prisma`, run `npx prisma db push` locally to sync the schema.

---

## Shopify API Version

The API version is pinned to `2024-10` in [lib/shopify.ts](./lib/shopify.ts). Shopify deprecates API versions quarterly. Update `SHOPIFY_API_VERSION` in that file when upgrading.
