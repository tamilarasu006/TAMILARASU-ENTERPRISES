export const CHART_COLORS = [
  '#102A43', // Primary Navy Blue
  '#16865D', // Secondary Emerald Green
  '#D4A64A', // Premium Gold Accent
  '#1D5B79', // Deep Steel Blue
  '#2E7D6F', // Forest Teal
  '#C0392B', // Alert Crimson
  '#52606D', // Corporate Slate
  '#BC8E34', // Antique Gold
];

export const formatINR = (val) => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  const num = Number(val);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: num % 1 === 0 ? 0 : 2 })}`;
};

export const formatCompactINR = (val) => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  const n = Number(val);
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
};

export const formatMetricValue = (metric) => {
  if (!metric || metric.dataAvailable === false || metric.value === null || metric.value === undefined) {
    return 'N/A';
  }
  if (metric.unit === 'currency') return formatINR(metric.value);
  if (metric.unit === 'percent') return `${Number(metric.value).toFixed(1)}%`;
  if (metric.unit === 'days') return `${Number(metric.value).toFixed(1)}d`;
  if (metric.unit === 'hours') return `${Number(metric.value).toFixed(1)}h`;
  return Number(metric.value).toLocaleString('en-IN');
};

export const formatLabel = (str) =>
  String(str || '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const severityBadgeClass = (severity) => {
  switch (String(severity || '').toUpperCase()) {
    case 'CRITICAL':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'HIGH':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'MEDIUM':
      return 'bg-[#FBF4E4] text-[#8A6619] border-[#D4A64A]/50';
    default:
      return 'bg-[#E6F4EE] text-[#102A43] border-[#D9E2DC]';
  }
};
