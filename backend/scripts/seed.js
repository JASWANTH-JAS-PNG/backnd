/**
 * seed.js — inserts 200,000 products in a single SQL statement.
 *
 * Fast approach: PostgreSQL's generate_series() produces all rows server-side
 * inside one INSERT … SELECT. No application-side loop, no N round-trips.
 * On a typical Neon/Supabase free tier this completes in ~5–15 seconds.
 *
 * Run: node scripts/seed.js
 * Optional: node scripts/seed.js --clear   (truncates first)
 */
require('dotenv').config();
const pool = require('../src/db');

const TOTAL = 200_000;

const CATEGORIES = [
  'Electronics',
  'Clothing',
  'Food & Grocery',
  'Books',
  'Sports & Outdoors',
  'Home & Garden',
  'Toys & Games',
  'Beauty & Personal Care',
  'Automotive',
  'Pet Supplies',
];

// Build a Postgres literal array string: ARRAY['a','b',...]
const pgCategoryArray = `ARRAY[${CATEGORIES.map((c) => `'${c.replace("'", "''")}'`).join(', ')}]`;

async function seed() {
  const shouldClear = process.argv.includes('--clear');

  const client = await pool.connect();
  try {
    if (shouldClear) {
      console.log('Truncating products table…');
      await client.query('TRUNCATE TABLE products RESTART IDENTITY');
    }

    console.log(`Seeding ${TOTAL.toLocaleString()} products…`);
    const start = Date.now();

    /*
     * Single INSERT … SELECT using generate_series:
     *
     * - name:       "Product <N>"  (varied enough to be realistic)
     * - category:   round-robin from the 10 categories
     * - price:      random $10 – $1000 rounded to 2 dp
     * - created_at: random timestamp within the last 2 years
     * - updated_at: random timestamp within the last 30 days
     *
     * Using random() ensures realistic timestamp spread so the
     * cursor pagination has genuinely mixed ordering.
     */
    await client.query(`
      INSERT INTO products (name, category, price, created_at, updated_at)
      SELECT
        'Product ' || i                                               AS name,
        (${pgCategoryArray})[(i % ${CATEGORIES.length}) + 1]         AS category,
        ROUND((random() * 990 + 10)::numeric, 2)                     AS price,
        NOW() - (random() * INTERVAL '2 years')                      AS created_at,
        NOW() - (random() * INTERVAL '30 days')                      AS updated_at
      FROM generate_series(1, ${TOTAL}) AS i
    `);

    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`Done — ${TOTAL.toLocaleString()} products inserted in ${elapsed}s.`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
