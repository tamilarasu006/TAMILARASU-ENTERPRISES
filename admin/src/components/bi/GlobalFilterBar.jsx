import React, { useState } from 'react';
import { Calendar, Filter, RefreshCw, Printer, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';

const DATE_PRESETS = [
  { value: 'allTime', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7days', label: 'Last 7 Days' },
  { value: 'last30days', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'thisQuarter', label: 'This Quarter' },
  { value: 'thisYear', label: 'This Year' },
  { value: 'previousYear', label: 'Previous Year' },
  { value: 'custom', label: 'Custom Range' },
];

export default function GlobalFilterBar({ filters, onChange, onReset, onRefresh, filterOptions, loading }) {
  const [expanded, setExpanded] = useState(false);

  const activeExtraCount = [
    filters.productId,
    filters.category,
    filters.customerId,
    filters.farmerId,
    filters.orderStatus,
    filters.paymentStatus,
    filters.shipmentStatus,
    filters.location,
    filters.country,
    filters.currency,
  ].filter(Boolean).length;

  const setField = (key, value) => onChange({ ...filters, [key]: value });

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-3 sm:p-4 mb-5 print:hidden">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-slate-600 text-xs font-semibold">
          <Calendar className="w-4 h-4 text-[#16865D]" />
          <select
            value={filters.datePreset}
            onChange={(e) => setField('datePreset', e.target.value)}
            className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-[#263238] focus:ring-2 focus:ring-[#16865D] outline-none"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        {filters.datePreset === 'custom' && (
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={filters.startDate || ''}
              onChange={(e) => setField('startDate', e.target.value)}
              className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={filters.endDate || ''}
              onChange={(e) => setField('endDate', e.target.value)}
              className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
            />
          </div>
        )}

        <select
          value={filters.granularity}
          onChange={(e) => setField('granularity', e.target.value)}
          className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-[#263238] focus:ring-2 focus:ring-[#16865D] outline-none"
          title="Time series grouping"
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="yearly">Yearly</option>
        </select>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
            activeExtraCount > 0 ? 'bg-[#E6F4EE] border-[#16865D]/50 text-[#16865D]' : 'bg-[#F2F6F3] border-slate-200 text-[#263238] hover:bg-slate-100'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Filters {activeExtraCount > 0 ? `(${activeExtraCount})` : ''}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <div className="ml-auto flex items-center gap-2">
          {(activeExtraCount > 0 || filters.datePreset !== 'allTime') && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#102A43] rounded-lg hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold hover:bg-[#0B1F33] disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-[#263238] text-xs font-semibold hover:bg-[#F2F6F3] transition"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <FilterSelect label="Category" value={filters.category} onChange={(v) => setField('category', v)} options={(filterOptions?.categories || []).map((c) => ({ value: c, label: c }))} />
          <FilterSelect label="Product" value={filters.productId} onChange={(v) => setField('productId', v)} options={(filterOptions?.products || []).map((p) => ({ value: p.id, label: p.name }))} />
          <FilterSelect label="Customer" value={filters.customerId} onChange={(v) => setField('customerId', v)} options={(filterOptions?.customers || []).map((c) => ({ value: c.id, label: c.name }))} />
          <FilterSelect label="Farmer" value={filters.farmerId} onChange={(v) => setField('farmerId', v)} options={(filterOptions?.farmers || []).map((f) => ({ value: f.id, label: f.name }))} />
          <FilterSelect label="Order Status" value={filters.orderStatus} onChange={(v) => setField('orderStatus', v)} options={(filterOptions?.orderStatuses || []).map((s) => ({ value: s, label: s }))} />
          <FilterSelect label="Payment Status" value={filters.paymentStatus} onChange={(v) => setField('paymentStatus', v)} options={(filterOptions?.paymentStatuses || []).map((s) => ({ value: s, label: s }))} />
          <FilterSelect label="Shipment Status" value={filters.shipmentStatus} onChange={(v) => setField('shipmentStatus', v)} options={(filterOptions?.shipmentStatuses || []).map((s) => ({ value: s, label: s }))} />
          <FilterSelect label="Location" value={filters.location} onChange={(v) => setField('location', v)} options={(filterOptions?.locations || []).map((l) => ({ value: l, label: l }))} />
          <FilterSelect label="Country" value={filters.country} onChange={(v) => setField('country', v)} options={(filterOptions?.countries || []).map((c) => ({ value: c, label: c }))} />
          <FilterSelect label="Currency" value={filters.currency} onChange={(v) => setField('currency', v)} options={(filterOptions?.currencies || []).map((c) => ({ value: c, label: c }))} />
        </div>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="text-[10px] font-semibold uppercase text-slate-500 tracking-wide">{label}</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-[#F2F6F3] text-[#263238] focus:ring-2 focus:ring-[#16865D] outline-none"
      >
        <option value="">All</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </label>
  );
}
