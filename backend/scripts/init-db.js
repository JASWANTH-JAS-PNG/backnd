/**
 * init-db.js — creates the products table and indexes.
 * Run once before seeding: node scripts/init-db.js
 */
require('dotenv').config();
const pool = require('../src/db');

async function init() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id          BIGSERIAL PRIMARY KEY,
        name        VARCHAR(255)   NOT NULL,
        category    VARCHAR(100)   NOT NULL,
        price       NUMERIC(10,2)  NOT NULL,
        created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `);

    /*
     * Composite indexes that match the two query shapes we run:
     *
     *  1. (created_at DESC, id DESC)
     *     — full browse, no category filter
     *
     *  2. (category, created_at DESC, id DESC)
     *     — browse filtered by category
     *
     * The cursor WHERE clause uses row-value comparison:
     *   (created_at < $1) OR (created_at = $1 AND id < $2)
     * PostgreSQL can satisfy this with either index via an index scan.
     */
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_products_created_at_id
        ON products (created_at DESC, id DESC)
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_products_category_created_at_id
        ON products (category, created_at DESC, id DESC)
    `);

    await client.query('COMMIT');
    console.log('Database initialized successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Init failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

init();
