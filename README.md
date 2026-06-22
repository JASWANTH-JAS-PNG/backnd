# CodeVector Internship Task — Product Browser API

A backend that lets someone browse ~200,000 products (newest first), filter by category, and paginate through them with **no duplicates or missed items** even while data is actively changing.

---

## Live URLs

| Service | URL |
|---------|-----|
| API | `https://<your-render-service>.onrender.com` |
| Frontend | `https://<your-frontend>.onrender.com` |

---

## Quick Start (local)

```bash
# 1. Clone and install
cd backend && npm install

# 2. Create .env from example and fill in your Neon/Supabase DATABASE_URL
cp .env.example .env

# 3. Create table + indexes
npm run db:init

# 4. Seed 200,000 products (single SQL statement, ~5-15s)
npm run seed

# 5. Start the API
npm run dev        # dev (nodemon)
npm start          # production
```

Frontend (bonus):
```bash
cd frontend && npm install
# Set REACT_APP_API_URL in .env if API is on a different origin
npm start
```

---

## API Reference

### `GET /api/products`

Browse products, newest first.

| Parameter  | Type   | Default | Description                              |
|------------|--------|---------|------------------------------------------|
| `category` | string | —       | Filter by exact category name            |
| `cursor`   | string | —       | Opaque cursor from previous response     |
| `limit`    | number | `20`    | Page size (1–100)                        |

**Response:**
```json
{
  "data": [
    { "id": 1, "name": "Product 1", "category": "Electronics",
      "price": "499.99", "created_at": "...", "updated_at": "..." }
  ],
  "pagination": {
    "limit": 20,
    "hasNextPage": true,
    "nextCursor": "eyJjcmVhdGVkX2F0...",
    "count": 20
  }
}
```

Pass `nextCursor` as `cursor` on the next request to get the next page.

### `GET /api/products/categories`

Returns all distinct categories with counts.

### `GET /api/products/:id`

Single product by integer ID.

### `POST /api/products`

Add new products (used to demonstrate live-update consistency).

```json
{ "products": [{ "name": "New item", "category": "Books", "price": 19.99 }] }
```

### `GET /health`

Health check.

---

## Design Decisions

### Why cursor-based pagination, not offset?

With **offset pagination** (`LIMIT 20 OFFSET 400`), if 50 new products are inserted while someone is on page 20, those 50 rows push everything down. The user's next page request would re-show the 50 products they already saw, or skip 50 they haven't seen yet.

**Cursor-based pagination** uses a stable "bookmark" — the `(created_at, id)` of the last item seen. The next page query asks for rows *strictly before that bookmark* in the sort order:

```sql
WHERE (created_at < $cursor_created_at)
   OR (created_at = $cursor_created_at AND id < $cursor_id)
ORDER BY created_at DESC, id DESC
LIMIT $limit
```

New products always land at the TOP (newer `created_at`), so they never disturb in-progress browsing. Updates to existing rows change `updated_at` but not `created_at`, so products stay in place. **Result: zero duplicates, zero missed items.**

### Why PostgreSQL?

- Row-value comparisons (`(a, b) < (c, d)`) are first-class SQL — the cursor WHERE clause maps directly to an index scan.
- Neon and Supabase offer a free tier with no credit card required.
- `generate_series()` lets us seed 200,000 rows in a single statement instead of a slow loop.

### Indexes

```sql
-- Full browse (no category filter)
CREATE INDEX idx_products_created_at_id
  ON products (created_at DESC, id DESC);

-- Filtered browse
CREATE INDEX idx_products_category_created_at_id
  ON products (category, created_at DESC, id DESC);
```

Both index shapes match the ORDER BY clause and the cursor WHERE condition, so PostgreSQL does an index scan — O(log N + page_size), not a sequential scan.

### Seed script

Uses a single `INSERT … SELECT generate_series(1, 200000)` statement. All 200,000 rows are generated server-side in one round-trip. On a free Neon instance this takes ~5–15 seconds vs. minutes for a loop approach.

---

## What I'd Improve With More Time

1. **Keyset pagination with a tie-breaker sequence** — `created_at` can collide for many rows inserted in the same millisecond. The `id` (BIGSERIAL) covers this, but an explicit check is worth adding.
2. **Total count** — a cheap approximate count via `pg_class.reltuples` for the UI without a full table scan.
3. **Search** — full-text index on `name` using `tsvector`.
4. **Rate limiting** — `express-rate-limit` on the API.
5. **Automated tests** — Jest + `pg-mem` for fast unit tests of the pagination logic without a live DB.

---

## How I Used AI

- **What it helped with:** Boilerplate setup (package.json, express wiring, CORS config), CSS styling for the React UI, and the README structure.
- **What I designed myself:** The cursor-based pagination strategy, the exact SQL query shape and index design, the `generate_series` seed approach, and the cursor encoding/decoding logic.
- **Where I caught it being wrong:** Initial AI suggestion used `OFFSET` pagination — I replaced it with cursor-based after understanding the consistency requirement. AI also suggested a loop-based seed script which I replaced with the single-statement `generate_series` approach.
