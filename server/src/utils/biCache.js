/**
 * Bounded in-memory TTL cache for expensive BI aggregations.
 * Prevents repeated dashboard polling from overloading PostgreSQL.
 */

const DEFAULT_TTL_MS = 60 * 1000; // 60 seconds
const MAX_ENTRIES = 250;

const store = new Map();

const buildCacheKey = (namespace, role, filters = {}) => {
  const stable = {
    ns: namespace,
    role,
    preset: filters.dateRange?.preset,
    start: filters.dateRange?.start?.toISOString?.() || null,
    end: filters.dateRange?.end?.toISOString?.() || null,
    granularity: filters.granularity,
    productId: filters.productId,
    category: filters.category,
    customerId: filters.customerId,
    farmerId: filters.farmerId,
    orderStatus: filters.orderStatus,
    paymentStatus: filters.paymentStatus,
    shipmentStatus: filters.shipmentStatus,
    location: filters.location,
    country: filters.country,
    currency: filters.currency,
  };
  return JSON.stringify(stable);
};

const get = (key) => {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  // Refresh LRU order
  store.delete(key);
  store.set(key, entry);
  return entry.value;
};

const set = (key, value, ttlMs = DEFAULT_TTL_MS) => {
  if (store.size >= MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
};

const clear = () => {
  const count = store.size;
  store.clear();
  return count;
};

const stats = () => ({
  entries: store.size,
  maxEntries: MAX_ENTRIES,
  defaultTtlMs: DEFAULT_TTL_MS,
});

module.exports = { buildCacheKey, get, set, clear, stats, DEFAULT_TTL_MS };
