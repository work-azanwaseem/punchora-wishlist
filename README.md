# Shopify Wishlist App

A Shopify custom app backend that stores and updates customer wishlists using Shopify customer metafields.

Built with **Next.js**, **TypeScript**, **Prisma**, and **Supabase**.

---

## How It Works

1. A merchant installs the app via the OAuth flow (`/api/auth`)
2. The app stores the shop's access token in Supabase
3. Your storefront calls `POST /api/wishlist` with a customer ID and wishlist array
4. The app updates the customer's `custom.wishlist` metafield via Shopify's Admin GraphQL API

---

## Prerequisites

- Node.js 18+
- A [Shopify Partners account](https://partners.shopify.com) with a custom app created
- A [Supabase](https://supabase.com) project

---

## Local Development Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in all values in `.env.local`. See [Environment Variables](#environment-variables) below.

### 3. Push the database schema

```bash
npx prisma db push
```

This creates the `shops` table in your Supabase project using the `DIRECT_URL` connection.

### 4. Start the dev server

```bash
npm run dev
```

### 5. Expose your local server for OAuth

Shopify requires a public HTTPS URL for the OAuth redirect. Use [ngrok](https://ngrok.com):

```bash
ngrok http 3000
```

Set `HOST` in `.env.local` to the ngrok HTTPS URL (e.g. `https://abc123.ngrok.io`).

---

## Environment Variables

| Variable            | Description                                                        |
|---------------------|--------------------------------------------------------------------|
| `SHOPIFY_API_KEY`   | From Shopify Partners → Apps → API credentials                     |
| `SHOPIFY_API_SECRET`| From Shopify Partners → Apps → API credentials                     |
| `SCOPES`            | `read_customers,write_customers`                                   |
| `HOST`              | Your app's public URL (no trailing slash)                          |
| `DATABASE_URL`      | Supabase pooled connection string (port 6543, with `?pgbouncer=true`) |
| `DIRECT_URL`        | Supabase direct connection string (port 5432, for migrations)      |

---

## Shopify Partners Dashboard Setup

1. Go to [partners.shopify.com](https://partners.shopify.com) → Apps → Create app
2. Set **App URL**: `https://your-app.vercel.app`
3. Add **Allowed redirect URL**: `https://your-app.vercel.app/api/auth/callback`
4. Note your **API key** and **API secret key**

---

## API Reference

### `GET /api/auth?shop=your-store.myshopify.com`

Starts the OAuth install flow. Redirects the merchant to Shopify's consent screen.

**Query params:**
- `shop` — The store's `.myshopify.com` domain (required)

---

### `GET /api/auth/callback`

Shopify redirects here after the merchant grants permission. Validates the HMAC signature, exchanges the code for an access token, and stores it in the database.

---

### `POST /api/wishlist`

Updates a customer's wishlist metafield.

**Query params:**
- `shop` — The store's `.myshopify.com` domain (or send as `x-shopify-shop-domain` header)

**Request body:**
```json
{
  "customerId": "1234567890",
  "wishlist": [
    { "productId": "gid://shopify/Product/111", "addedAt": "2026-03-20T00:00:00Z" }
  ]
}
```

- `customerId` — Customer numeric ID or full GID (`gid://shopify/Customer/...`)
- `wishlist` — Array of any shape; stored as JSON in the metafield

**Success response (200):**
```json
{
  "success": true,
  "metafields": [
    {
      "id": "gid://shopify/Metafield/...",
      "namespace": "custom",
      "key": "wishlist",
      "value": "[{...}]"
    }
  ]
}
```

**Error responses:**
- `400` — Invalid shop domain or missing/invalid body fields
- `401` — Shop not installed (no access token in DB)
- `405` — Method not allowed (non-POST)
- `422` — Shopify userErrors (e.g. invalid metafield type)
- `502` — Shopify API transport error
- `500` — Internal server error

---

## Testing the Wishlist Endpoint

After completing OAuth install:

```bash
curl -X POST "https://your-app.vercel.app/api/wishlist?shop=your-store.myshopify.com" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "1234567890",
    "wishlist": [
      { "productId": "gid://shopify/Product/111", "addedAt": "2026-03-20T00:00:00Z" }
    ]
  }'
```

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full Vercel deployment instructions.
See [SUPABASE_DEPLOYMENT.md](./SUPABASE_DEPLOYMENT.md) for Supabase setup details.
