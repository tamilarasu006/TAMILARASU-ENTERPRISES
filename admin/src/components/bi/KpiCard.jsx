import React from 'react';
import { TrendingUp, TrendingDown, Minus, Info, Lock } from 'lucide-react';
import { formatMetricValue } from './formatters';

export default function KpiCard({ title, metric, icon: Icon, accent = 'blue' }) {
  const accentStyles = {
    blue: 'border-t-blue-600 bg-blue-50 text-blue-700',
    emerald: 'border-t-emerald-600 bg-emerald-50 text-emerald-700',
    amber: 'border-t-amber-500 bg-amber-50 text-amber-700',
    violet: 'border-t-violet-600 bg-violet-50 text-violet-700',
    rose: 'border-t-rose-600 bg-rose-50 text-rose-700',
    cyan: 'border-t-cyan-600 bg-cyan-50 text-cyan-700',
    slate: 'border-t-slate-600 bg-slate-100 text-slate-700',
  };
  const chosen = accentStyles[accent] || accentStyles.blue;
  const [borderCls, iconBg, iconColor] = chosen.split(' ');

  const isUnavailable = !metric || metric.dataAvailable === false || metric.value === null;
  const isRestricted = isUnavailable && String(metric?.note || '').toLowerCase().includes('restricted');

  const trend = metric?.trend || 'flat';
  const pct = metric?.changePercent;

  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 border-t-4 ${borderCls} p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[126px]`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 leading-tight">{title}</p>
        {Icon && (
          <div className={`p-2 rounded-lg shrink-0 ${iconBg}`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
        )}
      </div>

      <div className="mt-2">
        <div className={`text-2xl font-bold tracking-tight ${isUnavailable ? 'text-slate-400' : 'text-slate-900'}`}>
          {isRestricted ? (
            <span className="inline-flex items-center gap-1.5 text-base font-semibold text-slate-500">
              <Lock className="w-4 h-4" /> Restricted
            </span>
          ) : (
            formatMetricValue(metric)
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {!isUnavailable && pct !== null && pct !== undefined ? (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-semibold ${
                trend === 'up'
                  ? 'bg-emerald-50 text-emerald-700'
                  : trend === 'down'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {trend === 'up' && <TrendingUp className="w-3 h-3" />}
              {trend === 'down' && <TrendingDown className="w-3 h-3" />}
              {trend === 'flat' && <Minus className="w-3 h-3" />}
              {pct > 0 ? `+${pct}%` : `${pct}%`}
            </span>
          ) : null}

          {!isUnavailable && metric?.previousValue !== null && metric?.previousValue !== undefined && (
            <span className="text-slate-400">
              vs {metric.unit === 'currency' ? `₹${Number(metric.previousValue).toLocaleString('en-IN')}` : metric.unit === 'percent' ? `${metric.previousValue}%` : metric.previousValue}
            </span>
          )}

          {metric?.period && <span className="text-slate-400 ml-auto truncate max-w-[120px]">{metric.period}</span>}
        </div>

        {metric?.note && (
          <p className="mt-1.5 text-[11px] text-slate-500 flex items-start gap-1 leading-snug" title={metric.note}>
            <Info className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
            <span className="line-clamp-2">{metric.note}</span>
          </p>
        )}
      </div>
    </div>
  );
}
