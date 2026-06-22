import React, { useState, useEffect, useCallback, useRef } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || '/api';

const STYLES = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: #0f0f13;
    color: #e2e8f0;
    min-height: 100vh;
  }

  .header {
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
    border-bottom: 1px solid #2d2d44;
    padding: 1.25rem 2rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 100;
  }

  .header h1 {
    font-size: 1.4rem;
    font-weight: 700;
    background: linear-gradient(90deg, #60a5fa, #a78bfa);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .header .stats {
    font-size: 0.8rem;
    color: #64748b;
  }

  .main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  .controls {
    display: flex;
    gap: 1rem;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    align-items: center;
  }

  .category-scroll {
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    padding-bottom: 4px;
    flex: 1;
  }

  .category-scroll::-webkit-scrollbar { height: 3px; }
  .category-scroll::-webkit-scrollbar-thumb { background: #374151; border-radius: 3px; }

  .chip {
    padding: 0.35rem 0.9rem;
    border-radius: 99px;
    border: 1px solid #2d3748;
    background: #1a1a2e;
    color: #94a3b8;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s;
  }

  .chip:hover { border-color: #60a5fa; color: #60a5fa; }

  .chip.active {
    background: #1d4ed8;
    border-color: #3b82f6;
    color: #fff;
  }

  .limit-select {
    padding: 0.35rem 0.7rem;
    background: #1a1a2e;
    border: 1px solid #2d3748;
    border-radius: 8px;
    color: #94a3b8;
    font-size: 0.8rem;
    cursor: pointer;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 1rem;
  }

  .card {
    background: #16213e;
    border: 1px solid #1e293b;
    border-radius: 12px;
    padding: 1.1rem;
    transition: transform 0.15s, border-color 0.15s;
  }

  .card:hover { transform: translateY(-2px); border-color: #334155; }

  .card .category-badge {
    display: inline-block;
    font-size: 0.68rem;
    padding: 0.2rem 0.55rem;
    border-radius: 99px;
    background: #1e3a5f;
    color: #60a5fa;
    margin-bottom: 0.6rem;
    font-weight: 500;
  }

  .card .name {
    font-size: 0.95rem;
    font-weight: 600;
    color: #e2e8f0;
    margin-bottom: 0.4rem;
    line-height: 1.3;
  }

  .card .price {
    font-size: 1.15rem;
    font-weight: 700;
    color: #34d399;
  }

  .card .meta {
    font-size: 0.7rem;
    color: #475569;
    margin-top: 0.5rem;
  }

  .card .id {
    font-size: 0.68rem;
    color: #334155;
    margin-top: 0.25rem;
  }

  .pagination {
    display: flex;
    justify-content: center;
    gap: 0.75rem;
    margin-top: 2.5rem;
    flex-wrap: wrap;
  }

  .btn {
    padding: 0.55rem 1.4rem;
    border-radius: 8px;
    border: 1px solid #2d3748;
    background: #1a1a2e;
    color: #94a3b8;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.15s;
    font-weight: 500;
  }

  .btn:hover:not(:disabled) { background: #1d4ed8; border-color: #3b82f6; color: #fff; }
  .btn:disabled { opacity: 0.35; cursor: not-allowed; }
  .btn.primary { background: #1d4ed8; border-color: #3b82f6; color: #fff; }

  .status-bar {
    text-align: center;
    padding: 0.6rem;
    font-size: 0.78rem;
    color: #64748b;
    margin-bottom: 1rem;
  }

  .error-box {
    background: #2d1515;
    border: 1px solid #7f1d1d;
    border-radius: 8px;
    padding: 1rem;
    color: #f87171;
    text-align: center;
    margin-bottom: 1rem;
  }

  .skeleton {
    background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
    border-radius: 8px;
  }

  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

  .skeleton-card {
    background: #16213e;
    border: 1px solid #1e293b;
    border-radius: 12px;
    padding: 1.1rem;
  }

  .skeleton-card .sk-badge { height: 18px; width: 70px; margin-bottom: 10px; }
  .skeleton-card .sk-name { height: 16px; width: 100%; margin-bottom: 6px; }
  .skeleton-card .sk-name2 { height: 16px; width: 60%; margin-bottom: 10px; }
  .skeleton-card .sk-price { height: 20px; width: 80px; }

  .add-panel {
    background: #16213e;
    border: 1px solid #2d3748;
    border-radius: 12px;
    padding: 1.1rem;
    margin-bottom: 1.5rem;
  }

  .add-panel h3 { font-size: 0.85rem; color: #60a5fa; margin-bottom: 0.75rem; }

  .add-form {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    align-items: flex-end;
  }

  .add-form input, .add-form select {
    padding: 0.4rem 0.7rem;
    background: #0f0f13;
    border: 1px solid #2d3748;
    border-radius: 6px;
    color: #e2e8f0;
    font-size: 0.82rem;
  }

  .add-form input:focus, .add-form select:focus {
    outline: none;
    border-color: #3b82f6;
  }

  .tag { font-size: 0.7rem; color: #64748b; margin-top: 0.5rem; }
`;

const CATEGORIES = [
  'Electronics','Clothing','Food & Grocery','Books',
  'Sports & Outdoors','Home & Garden','Toys & Games',
  'Beauty & Personal Care','Automotive','Pet Supplies',
];

function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton sk-badge" />
      <div className="skeleton sk-name" style={{ marginTop: 10 }} />
      <div className="skeleton sk-name2" />
      <div className="skeleton sk-price" />
    </div>
  );
}

function ProductCard({ product }) {
  const date = new Date(product.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
  return (
    <div className="card">
      <span className="category-badge">{product.category}</span>
      <div className="name">{product.name}</div>
      <div className="price">${Number(product.price).toFixed(2)}</div>
      <div className="meta">Added {date}</div>
      <div className="id">ID #{product.id}</div>
    </div>
  );
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ hasNextPage: false, nextCursor: null });
  const [pageStack, setPageStack] = useState([]); // stack of cursors for "prev"
  const [currentCursor, setCurrentCursor] = useState(null);
  const [totalLoaded, setTotalLoaded] = useState(0);

  // Add products demo state
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', category: 'Electronics', price: '' });
  const [adding, setAdding] = useState(false);

  const fetchProducts = useCallback(async (cursor, category, pageLimit) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: pageLimit });
      if (category) params.set('category', category);
      if (cursor) params.set('cursor', cursor);

      const res = await fetch(`${API_BASE}/products?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setProducts(json.data);
      setPagination(json.pagination);
      setTotalLoaded(json.pagination.count);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/products/categories`)
      .then(r => r.json())
      .then(j => setCategories(j.data || []))
      .catch(() => {});
  }, []);

  // Reset and fetch on category/limit change
  useEffect(() => {
    setPageStack([]);
    setCurrentCursor(null);
    fetchProducts(null, selectedCategory, limit);
  }, [selectedCategory, limit, fetchProducts]);

  const handleNext = () => {
    setPageStack(s => [...s, currentCursor]);
    setCurrentCursor(pagination.nextCursor);
    fetchProducts(pagination.nextCursor, selectedCategory, limit);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrev = () => {
    const stack = [...pageStack];
    const prevCursor = stack.pop();
    setPageStack(stack);
    setCurrentCursor(prevCursor);
    fetchProducts(prevCursor, selectedCategory, limit);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategoryClick = (cat) => {
    setSelectedCategory(prev => prev === cat ? null : cat);
  };

  const handleAddProducts = async () => {
    if (!addForm.name || !addForm.price) return;
    setAdding(true);
    try {
      const res = await fetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products: [{ name: addForm.name, category: addForm.category, price: parseFloat(addForm.price) }],
        }),
      });
      if (!res.ok) throw new Error('Failed');
      setAddForm({ name: '', category: 'Electronics', price: '' });
      // Refresh first page to show the new product at the top
      setPageStack([]);
      setCurrentCursor(null);
      fetchProducts(null, selectedCategory, limit);
    } catch (e) {
      alert('Add failed: ' + e.message);
    } finally {
      setAdding(false);
    }
  };

  const page = pageStack.length + 1;

  return (
    <>
      <style>{STYLES}</style>

      <header className="header">
        <h1>Product Browser</h1>
        <span className="stats">200k+ products · Cursor pagination</span>
      </header>

      <main className="main">
        {/* Category filters */}
        <div className="controls">
          <div className="category-scroll">
            <button
              className={`chip ${!selectedCategory ? 'active' : ''}`}
              onClick={() => setSelectedCategory(null)}
            >
              All
            </button>
            {categories.map(c => (
              <button
                key={c.category}
                className={`chip ${selectedCategory === c.category ? 'active' : ''}`}
                onClick={() => handleCategoryClick(c.category)}
              >
                {c.category} <span style={{ opacity: 0.5 }}>({Number(c.count).toLocaleString()})</span>
              </button>
            ))}
          </div>
          <select
            className="limit-select"
            value={limit}
            onChange={e => setLimit(Number(e.target.value))}
          >
            {[10, 20, 50, 100].map(n => (
              <option key={n} value={n}>{n} / page</option>
            ))}
          </select>
          <button className="btn" onClick={() => setShowAdd(s => !s)}>
            {showAdd ? '✕ Close' : '+ Add Product'}
          </button>
        </div>

        {/* Add product panel (demo for live-update test) */}
        {showAdd && (
          <div className="add-panel">
            <h3>Add a new product (test live-update consistency)</h3>
            <div className="add-form">
              <input
                placeholder="Product name"
                value={addForm.name}
                onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                style={{ minWidth: 160 }}
              />
              <select
                value={addForm.category}
                onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))}
              >
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <input
                type="number"
                placeholder="Price"
                value={addForm.price}
                onChange={e => setAddForm(f => ({ ...f, price: e.target.value }))}
                style={{ width: 90 }}
                min="0"
                step="0.01"
              />
              <button className="btn primary" onClick={handleAddProducts} disabled={adding}>
                {adding ? 'Adding…' : 'Add'}
              </button>
            </div>
            <p className="tag">New product appears on page 1. Continue browsing from your current page — no duplicates or gaps.</p>
          </div>
        )}

        {error && <div className="error-box">Error: {error}</div>}

        <div className="status-bar">
          {loading
            ? 'Loading…'
            : `Page ${page} · Showing ${totalLoaded} products${selectedCategory ? ` in "${selectedCategory}"` : ''}`}
        </div>

        <div className="grid">
          {loading
            ? Array.from({ length: limit }).map((_, i) => <SkeletonCard key={i} />)
            : products.map(p => <ProductCard key={p.id} product={p} />)}
        </div>

        {/* Pagination */}
        <div className="pagination">
          <button className="btn" onClick={handlePrev} disabled={pageStack.length === 0 || loading}>
            ← Previous
          </button>
          <span style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem', color: '#64748b' }}>
            Page {page}
          </span>
          <button className="btn" onClick={handleNext} disabled={!pagination.hasNextPage || loading}>
            Next →
          </button>
        </div>
      </main>
    </>
  );
}
