# Supabase Setup Guide

## Why Supabase?

Supabase provides a managed PostgreSQL database that works excellently with Vercel's serverless architecture:
- **pgbouncer** built in — handles connection pooling for serverless functions
- **Two connection strings** — one for runtime (pooled), one for migrations (direct)
- **Free tier** — generous limits for custom app workloads
- **Dashboard** — easy to inspect data without external tools

---

## Step 1: Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in
2. Click **New Project**
3. Fill in:
   - **Name**: `na-wishlist` (or any name)
   - **Database Password**: generate a strong password and save it
   - **Region**: choose closest to your Vercel deployment region
4. Click **Create new project** and wait ~2 minutes

---

## Step 2: Get Your Connection Strings

1. In your project dashboard, go to **Settings** → **Database**
2. Scroll to **Connection string** section
3. You need **two** connection strings:

### Pooled Connection (for runtime — `DATABASE_URL`)
- Switch tab to **Transaction** mode (pgbouncer)
- Port: `6543`
- Copy the URI and append `?pgbouncer=true` if not already present

```
postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true
```

### Direct Connection (for migrations — `DIRECT_URL`)
- Switch tab to **Session** mode or use the direct connection
- Port: `5432`

```
postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres
```

> **Why two URLs?**
> pgbouncer (port 6543) uses connection pooling — great for serverless but doesn't support Prisma's migration protocol. Migrations must use the direct connection (port 5432). At runtime, always use the pooled URL.

---

## Step 3: Set Up the Database Schema

### Option A: Using Prisma (recommended)

From your local machine with `.env.local` configured:

```bash
npx prisma db push
```

This reads your `prisma/schema.prisma` and creates the `shops` table using `DIRECT_URL`.

To verify:
```bash
npx prisma studio
```

Opens a browser UI showing your database tables.

### Option B: Manual SQL

In Supabase dashboard → **SQL Editor**, paste and run the contents of [schema.sql](./schema.sql):

```sql
CREATE TABLE IF NOT EXISTS shops (
  id           TEXT        PRIMARY KEY,
  shop         TEXT        UNIQUE NOT NULL,
  access_token TEXT        NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## Step 4: Row Level Security (RLS)

By default, Supabase enables RLS on new tables, which blocks all access unless policies are defined.

Since this app accesses the database **server-side only** (never from the browser), you have two options:

### Option A: Disable RLS (simplest for a backend-only app)

In Supabase dashboard → **Table Editor** → `shops` → **RLS** → Toggle off.

### Option B: Keep RLS enabled and use service role key

If you prefer to keep RLS enabled, use the **service role** key (bypasses RLS) as the database password in your connection strings. The service role key is found in **Settings** → **API** → `service_role`.

> For a custom app backend that never exposes the database directly to end users, disabling RLS or using the service role is appropriate and safe.

---

## Step 5: Verify the Setup

After completing OAuth install (see [DEPLOYMENT.md](./DEPLOYMENT.md)), check your `shops` table in:

**Supabase Dashboard → Table Editor → shops**

You should see a row like:

| id         | shop                         | access_token       | created_at          | updated_at          |
|------------|------------------------------|--------------------|---------------------|---------------------|
| `clxyz...` | `your-store.myshopify.com`   | `shpat_abc123...`  | `2026-03-20 ...`    | `2026-03-20 ...`    |

---

## Connection Pooling Notes

Supabase's pgbouncer runs in **transaction mode** by default, which means:
- Each database call may use a different physical connection
- Prisma's prepared statements are disabled (handled by `?pgbouncer=true`)
- Maximum concurrent connections depends on your Supabase plan

For the Vercel free tier + Supabase free tier, this combination handles hundreds of concurrent requests comfortably.

---

## Troubleshooting

### `Error: Can't reach database server`
- Check that `DATABASE_URL` and `DIRECT_URL` are set correctly in your environment
- Ensure your IP is not blocked (Supabase free tier allows all IPs by default)

### `Error: prepared statement already exists`
- Ensure `?pgbouncer=true` is appended to `DATABASE_URL`
- This parameter disables prepared statements, which pgbouncer doesn't support

### `prisma db push` fails
- Verify `DIRECT_URL` points to port `5432` (not 6543)
- pgbouncer blocks the extended query protocol used by migrations
