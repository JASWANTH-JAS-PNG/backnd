const express = require('express');
const router = express.Router();
const pool = require('../db');

// Encode cursor: base64(JSON({created_at, id}))
function encodeCursor(created_at, id) {
  return Buffer.from(JSON.stringify({ created_at, id })).toString('base64url');
}

// Decode cursor: base64url -> {created_at, id}
function decodeCursor(cursor) {
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * GET /api/products
 * Query params:
 *   - category: filter by category (optional)
 *   - cursor:   opaque pagination cursor (optional, from previous response)
 *   - limit:    page size 1-100 (default 20)
 *
 * Cursor-based pagination guarantees:
 *  - No duplicates even if items are inserted while browsing
 *  - No missed items even if items are updated while browsing
 *
 * Why cursor over offset?
 *  Offset pagination breaks when rows shift (new inserts). A cursor that
 *  encodes (created_at, id) acts as a stable "bookmark" — the next page
 *  query asks for rows strictly before that bookmark in the sort order.
 *  New products land at the top (newer created_at) and never disturb
 *  in-progress browsing. Updates to existing rows change updated_at but
 *  NOT created_at, so they stay in place.
 */
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
    const category = req.query.category?.trim() || null;
    const cursorParam = req.query.cursor;

    let cursorCreatedAt = null;
    let cursorId = null;

    if (cursorParam) {
      const decoded = decodeCursor(cursorParam);
      if (!decoded) {
        return res.status(400).json({ error: 'Invalid cursor' });
      }
      cursorCreatedAt = decoded.created_at;
      cursorId = decoded.id;
    }

    // Build query dynamically based on whether cursor/category are present.
    // We use parameterized queries throughout — no string interpolation.
    const params = [];
    const conditions = [];

    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }

    if (cursorCreatedAt && cursorId) {
      // Rows that come AFTER the cursor in (created_at DESC, id DESC) order.
      // ROW comparison: (a, b) < (c, d)  ≡  a < c OR (a = c AND b < d)
      // PostgreSQL supports this natively and uses composite indexes for it.
      params.push(cursorCreatedAt, cursorId);
      const p1 = params.length - 1;
      const p2 = params.length;
      conditions.push(
        `(created_at < $${p1} OR (created_at = $${p1} AND id < $${p2}))`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    params.push(limit + 1); // fetch one extra to detect if there's a next page
    const limitParam = params.length;

    const sql = `
      SELECT id, name, category, price, created_at, updated_at
      FROM products
      ${whereClause}
      ORDER BY created_at DESC, id DESC
      LIMIT $${limitParam}
    `;

    const { rows } = await pool.query(sql, params);

    const hasNextPage = rows.length > limit;
    const items = hasNextPage ? rows.slice(0, limit) : rows;

    const lastItem = items[items.length - 1];
    const nextCursor = hasNextPage && lastItem
      ? encodeCursor(lastItem.created_at, lastItem.id)
      : null;

    res.json({
      data: items,
      pagination: {
        limit,
        hasNextPage,
        nextCursor,
        count: items.length,
      },
    });
  } catch (err) {
    console.error('GET /products error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/products/categories
 * Returns all distinct categories with product counts.
 */
router.get('/categories', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT category, COUNT(*) AS count
      FROM products
      GROUP BY category
      ORDER BY category ASC
    `);
    res.json({ data: rows });
  } catch (err) {
    console.error('GET /products/categories error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/products/:id
 * Returns a single product by id.
 */
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });

    const { rows } = await pool.query(
      'SELECT id, name, category, price, created_at, updated_at FROM products WHERE id = $1',
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ data: rows[0] });
  } catch (err) {
    console.error('GET /products/:id error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/products
 * Add one or more new products (used for testing the live-update scenario).
 * Body: { products: [{name, category, price}] }
 */
router.post('/', async (req, res) => {
  try {
    const products = req.body.products;
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ error: 'products array is required' });
    }
    if (products.length > 500) {
      return res.status(400).json({ error: 'Max 500 products per request' });
    }

    const values = [];
    const placeholders = products.map((p, i) => {
      const base = i * 3;
      values.push(p.name, p.category, parseFloat(p.price));
      return `($${base + 1}, $${base + 2}, $${base + 3})`;
    });

    const { rows } = await pool.query(
      `INSERT INTO products (name, category, price)
       VALUES ${placeholders.join(', ')}
       RETURNING id, name, category, price, created_at, updated_at`,
      values
    );

    res.status(201).json({ data: rows });
  } catch (err) {
    console.error('POST /products error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
