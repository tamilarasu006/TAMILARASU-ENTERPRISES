import React, { useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { Package, CheckCircle2, XCircle, AlertTriangle, Globe, TrendingUp } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { formatCompactINR, formatINR } from '../../../components/bi/formatters';

export default function ProductAnalytics({ data }) {
  const [compareIds, setCompareIds] = useState([]);
  if (!data) return null;
  const { kpis, products, bestSellers, lowStockItems, categoryPerformance, demandTrend, meta } = data;

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };
  const compared = (products || []).filter((p) => compareIds.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard title="Total Products" metric={kpis.totalProducts} icon={Package} accent="blue" />
        <KpiCard title="Active Products" metric={kpis.activeProducts} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Inactive Products" metric={kpis.inactiveProducts} icon={XCircle} accent="slate" />
        <KpiCard title="Low Stock Alerts" metric={kpis.lowStockAlerts} icon={AlertTriangle} accent="amber" />
        <KpiCard title="Export-Ready" metric={kpis.exportReadyProducts} icon={Globe} accent="cyan" />
        <KpiCard title="Units Sold" metric={kpis.totalUnitsSold} icon={TrendingUp} accent="violet" />
      </div>

      {meta?.inventoryNote && (
        <div className="bg-[#F2F6F3] border border-slate-200 rounded-lg px-4 py-2 text-xs text-slate-600">{meta.inventoryNote}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Category Performance (Revenue)" empty={!categoryPerformance?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#102A43" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Customer Demand Trend (Units Ordered)" empty={!demandTrend?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={demandTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="units" stroke="#16865D" fill="#E6F4EE" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {lowStockItems?.length > 0 && (
        <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-amber-900 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Low-Stock Products
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {lowStockItems.slice(0, 8).map((p) => (
              <div key={p.id} className="bg-white rounded-lg border border-amber-200 p-3 text-xs">
                <div className="font-semibold text-[#263238] truncate">{p.name}</div>
                <div className="text-slate-500">{p.category}</div>
                <div className="mt-1.5 flex justify-between items-center">
                  <span className="font-bold text-rose-700">Stock: {p.stock} {p.unit}</span>
                  <span className="text-[10px] text-slate-400">MOQ: {p.minimumOrderQuantity}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {compared.length > 0 && (
        <div className="bg-[#E6F4EE]/60 border border-[#D9E2DC] rounded-xl p-5 overflow-auto">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-[#102A43]">Product Comparison ({compared.length}/4)</h3>
            <button onClick={() => setCompareIds([])} className="text-xs text-[#16865D] hover:underline">Clear</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {compared.map((p) => (
              <div key={p.id} className="bg-white rounded-lg border border-[#D9E2DC] p-3 text-xs space-y-1">
                <p className="font-bold text-[#102A43]">{p.name}</p>
                <p className="text-slate-500">{p.category}</p>
                <p>Price: <strong>{formatINR(p.price)}</strong></p>
                <p>Revenue: <strong className="text-[#16865D]">{formatINR(p.revenue)}</strong></p>
                <p>Units Sold: <strong>{p.unitsSold}</strong></p>
                <p>RFQs: <strong>{p.quotationCount}</strong></p>
                <p>Stock: <strong>{p.stock}</strong></p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
        <h3 className="text-sm font-bold text-[#102A43] mb-1">Product Ranking & Demand Comparison</h3>
        <p className="text-xs text-slate-500 mb-3">Select up to 4 products to compare side-by-side.</p>
        <table className="w-full text-xs min-w-[720px]">
          <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-2 text-center">Cmp</th>
              <th className="py-2 px-3 text-left">Product</th>
              <th className="py-2 px-3 text-left">Category</th>
              <th className="py-2 px-3 text-right">Stock</th>
              <th className="py-2 px-3 text-right">Units Sold</th>
              <th className="py-2 px-3 text-right">RFQs</th>
              <th className="py-2 px-3 text-right">Revenue</th>
              <th className="py-2 px-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(bestSellers?.length ? products : products || []).slice(0, 30).map((p) => (
              <tr key={p.id} className="hover:bg-[#F2F6F3]">
                <td className="py-2 px-2 text-center">
                  <input type="checkbox" checked={compareIds.includes(p.id)} onChange={() => toggleCompare(p.id)} />
                </td>
                <td className="py-2 px-3 font-medium text-[#263238]">{p.name}</td>
                <td className="py-2 px-3 text-slate-500">{p.category}</td>
                <td className={`py-2 px-3 text-right font-medium ${p.lowStock ? 'text-rose-600' : ''}`}>{p.stock}</td>
                <td className="py-2 px-3 text-right">{p.unitsSold}</td>
                <td className="py-2 px-3 text-right">{p.quotationCount}</td>
                <td className="py-2 px-3 text-right font-semibold text-[#16865D]">{formatINR(p.revenue)}</td>
                <td className="py-2 px-3 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${p.isActive ? 'bg-[#E6F4EE] text-[#16865D]' : 'bg-slate-100 text-slate-600'}`}>
                    {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
