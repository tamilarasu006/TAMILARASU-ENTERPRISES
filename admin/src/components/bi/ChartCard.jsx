import React from 'react';
import { BarChart3 } from 'lucide-react';

export default function ChartCard({ title, subtitle, action, children, empty = false, emptyMessage = 'No data available for the selected filters.', heightClass = 'h-72' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {empty ? (
        <div className={`${heightClass} flex flex-col items-center justify-center text-slate-400 text-xs text-center px-4`}>
          <BarChart3 className="w-8 h-8 mb-2 opacity-40" />
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className={`w-full ${heightClass}`}>{children}</div>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Loading analytics...' }) {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-slate-200/70 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-72 bg-slate-200/70 rounded-xl" />
        <div className="h-72 bg-slate-200/70 rounded-xl" />
      </div>
      <p className="text-center text-xs text-slate-400">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center">
      <p className="text-sm font-semibold text-rose-800">{message || 'Failed to load analytics data.'}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 px-4 py-1.5 bg-rose-600 text-white text-xs font-semibold rounded-lg hover:bg-rose-700 transition"
        >
          Retry
        </button>
      )}
    </div>
  );
}
