/**
 * Global BI date-range and filter parsing utilities.
 * Ensures every KPI card, chart, and report uses consistent windows
 * and accurate equal-length previous-period comparisons.
 */

const VALID_PRESETS = [
  'today',
  'yesterday',
  'last7days',
  'last30days',
  'thisMonth',
  'lastMonth',
  'thisQuarter',
  'thisYear',
  'previousYear',
  'allTime',
  'custom',
];

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const endOfDay = (d) => {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
};

const parseDateSafe = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const resolveDateRange = (preset = 'thisMonth', customStart = null, customEnd = null) => {
  const now = new Date();
  const safePreset = VALID_PRESETS.includes(preset) ? preset : 'thisMonth';
  let start = null;
  let end = endOfDay(now);
  let label = 'This Month';

  switch (safePreset) {
    case 'today':
      start = startOfDay(now);
      end = endOfDay(now);
      label = 'Today';
      break;
    case 'yesterday': {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      start = startOfDay(y);
      end = endOfDay(y);
      label = 'Yesterday';
      break;
    }
    case 'last7days': {
      const s = new Date(now);
      s.setDate(s.getDate() - 6);
      start = startOfDay(s);
      end = endOfDay(now);
      label = 'Last 7 Days';
      break;
    }
    case 'last30days': {
      const s = new Date(now);
      s.setDate(s.getDate() - 29);
      start = startOfDay(s);
      end = endOfDay(now);
      label = 'Last 30 Days';
      break;
    }
    case 'thisMonth':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = endOfDay(now);
      label = 'This Month';
      break;
    case 'lastMonth':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      label = 'Last Month';
      break;
    case 'thisQuarter': {
      const q = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), q * 3, 1, 0, 0, 0, 0);
      end = endOfDay(now);
      label = `Q${q + 1} ${now.getFullYear()}`;
      break;
    }
    case 'thisYear':
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = endOfDay(now);
      label = `Year ${now.getFullYear()}`;
      break;
    case 'previousYear':
      start = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      label = `Year ${now.getFullYear() - 1}`;
      break;
    case 'allTime':
      start = null;
      end = endOfDay(now);
      label = 'All Time';
      break;
    case 'custom': {
      const ps = parseDateSafe(customStart);
      const pe = parseDateSafe(customEnd);
      if (ps && pe && ps <= pe) {
        start = startOfDay(ps);
        end = endOfDay(pe);
        label = `${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`;
      } else {
        const s = new Date(now);
        s.setDate(s.getDate() - 29);
        start = startOfDay(s);
        end = endOfDay(now);
        label = 'Last 30 Days (defaulted)';
      }
      break;
    }
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = endOfDay(now);
      label = 'This Month';
  }

  // Equal-length previous period for comparison
  let prevStart = null;
  let prevEnd = null;
  let prevLabel = 'No Prior Period';

  if (start && end) {
    if (safePreset === 'thisMonth') {
      prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const day = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate());
      prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, day, 23, 59, 59, 999);
      prevLabel = 'Same Days Last Month';
    } else if (safePreset === 'lastMonth') {
      prevStart = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0);
      prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999);
      prevLabel = 'Previous Month';
    } else if (safePreset === 'previousYear') {
      prevStart = new Date(now.getFullYear() - 2, 0, 1, 0, 0, 0, 0);
      prevEnd = new Date(now.getFullYear() - 2, 11, 31, 23, 59, 59, 999);
      prevLabel = `Year ${now.getFullYear() - 2}`;
    } else {
      const durationMs = Math.max(end.getTime() - start.getTime() + 1, 86400000);
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - durationMs + 1);
      prevLabel = `Previous ${Math.round(durationMs / 86400000)} day(s)`;
    }
  }

  return {
    preset: safePreset,
    label,
    start,
    end,
    prevStart,
    prevEnd,
    prevLabel,
  };
};

const cleanStr = (val) => {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed && trimmed !== 'ALL' && trimmed !== 'all' ? trimmed.slice(0, 120) : null;
};

const parseBIFilters = (query = {}) => {
  const dateRange = resolveDateRange(query.datePreset || query.preset || 'allTime', query.startDate, query.endDate);
  const granularity = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'].includes(query.granularity)
    ? query.granularity
    : 'monthly';

  return {
    dateRange,
    granularity,
    productId: cleanStr(query.productId),
    category: cleanStr(query.category),
    customerId: cleanStr(query.customerId),
    farmerId: cleanStr(query.farmerId),
    orderStatus: cleanStr(query.orderStatus),
    paymentStatus: cleanStr(query.paymentStatus),
    shipmentStatus: cleanStr(query.shipmentStatus),
    location: cleanStr(query.location),
    country: cleanStr(query.country),
    currency: cleanStr(query.currency),
    search: cleanStr(query.search),
    sortBy: cleanStr(query.sortBy),
    sortOrder: query.sortOrder === 'asc' ? 'asc' : 'desc',
    page: Math.max(1, parseInt(query.page, 10) || 1),
    limit: Math.min(200, Math.max(1, parseInt(query.limit, 10) || 25)),
    noCache: query.refresh === 'true' || query.noCache === 'true',
  };
};

const dateWhere = (field, start, end) => {
  if (!start && !end) return {};
  const range = {};
  if (start) range.gte = start;
  if (end) range.lte = end;
  return { [field]: range };
};

const buildKpiMetric = (current, previous, periodLabel, opts = {}) => {
  const cur = Number.isFinite(current) ? Number(current) : null;
  const prev = Number.isFinite(previous) ? Number(previous) : null;

  let changePercent = null;
  let trend = 'flat';

  if (cur !== null && prev !== null) {
    if (prev === 0) {
      if (cur > 0) {
        changePercent = 100;
        trend = 'up';
      } else if (cur < 0) {
        changePercent = -100;
        trend = 'down';
      } else {
        changePercent = 0;
        trend = 'flat';
      }
    } else {
      changePercent = Number((((cur - prev) / Math.abs(prev)) * 100).toFixed(1));
      trend = changePercent > 0.05 ? 'up' : changePercent < -0.05 ? 'down' : 'flat';
    }
  }

  return {
    value: cur !== null ? Number(cur.toFixed(opts.decimals ?? 2)) : null,
    previousValue: prev !== null ? Number(prev.toFixed(opts.decimals ?? 2)) : null,
    changePercent,
    trend,
    period: periodLabel,
    dataAvailable: opts.dataAvailable !== undefined ? opts.dataAvailable : cur !== null,
    note: opts.note || null,
    unit: opts.unit || 'number',
  };
};

const bucketKeyForDate = (date, granularity = 'monthly') => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  if (granularity === 'daily') return `${y}-${m}-${day}`;
  if (granularity === 'weekly') {
    const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  if (granularity === 'quarterly') {
    return `${y}-Q${Math.floor(d.getMonth() / 3) + 1}`;
  }
  if (granularity === 'yearly') return `${y}`;
  return `${y}-${m}`;
};

module.exports = {
  VALID_PRESETS,
  resolveDateRange,
  parseBIFilters,
  dateWhere,
  buildKpiMetric,
  bucketKeyForDate,
};
