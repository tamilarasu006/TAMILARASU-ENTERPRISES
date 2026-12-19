import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { ShoppingBag, Clock, CheckCircle2, XCircle, AlertTriangle, Percent, Timer, Cog } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { formatINR, formatLabel } from '../../../components/bi/formatters';

export default function OrderAnalytics({ data }) {
  if (!data) return null;
  const { kpis, bottlenecks, statusTrends, delayedOrders, meta } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Orders" metric={kpis.totalOrders} icon={ShoppingBag} accent="blue" />
        <KpiCard title="Pending" metric={kpis.pendingOrders} icon={Clock} accent="amber" />
        <KpiCard title="Processing" metric={kpis.processingOrders} icon={Cog} accent="violet" />
        <KpiCard title="Completed" metric={kpis.completedOrders} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Delayed Orders" metric={kpis.delayedOrders} icon={AlertTriangle} accent="rose" />
        <KpiCard title="Confirmed" metric={kpis.confirmedOrders} icon={CheckCircle2} accent="cyan" />
        <KpiCard title="Cancelled" metric={kpis.cancelledOrders} icon={XCircle} accent="rose" />
        <KpiCard title="Fulfilment Rate" metric={kpis.fulfilmentRate} icon={Percent} accent="emerald" />
        <KpiCard title="Cancellation Rate" metric={kpis.cancellationRate} icon={Percent} accent="rose" />
        <KpiCard title="Avg Processing Time" metric={kpis.avgProcessingDays} icon={Timer} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Order Lifecycle Bottlenecks"
          subtitle="Open orders currently waiting in each stage"
          empty={!bottlenecks?.some((b) => b.count > 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bottlenecks.map((b) => ({ ...b, label: formatLabel(b.status) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" name="Open Orders" fill="#d97706" radius={[6, 6, 0, 0]} barSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Order Lifecycle Trends" empty={!statusTrends?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={statusTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="total" name="Total" stroke="#1d4ed8" fill="#dbeafe" strokeWidth={2} />
              <Area type="monotone" dataKey="completed" name="Completed" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
              <Area type="monotone" dataKey="cancelled" name="Cancelled" stroke="#dc2626" fill="#fee2e2" strokeWidth={1.5} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900">Delayed Open Orders Attention Queue</h3>
          <span className="text-[11px] text-slate-500">{meta?.delayRule}</span>
        </div>
        <table className="w-full text-xs min-w-[640px]">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Order #</th>
              <th className="py-2 px-3 text-left">Customer</th>
              <th className="py-2 px-3 text-left">Status</th>
              <th className="py-2 px-3 text-right">Age (Days)</th>
              <th className="py-2 px-3 text-right">Amount</th>
              <th className="py-2 px-3 text-left">Delay Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(delayedOrders || []).length === 0 ? (
              <tr><td colSpan={6} className="py-6 text-center text-emerald-700 font-medium">No delayed open orders detected.</td></tr>
            ) : (
              delayedOrders.map((o) => (
                <tr key={o.id} className="hover:bg-rose-50/40">
                  <td className="py-2 px-3 font-semibold text-slate-900">{o.orderNumber}</td>
                  <td className="py-2 px-3">{o.customer}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">{o.status}</span></td>
                  <td className="py-2 px-3 text-right font-bold text-rose-700">{o.ageDays}d</td>
                  <td className="py-2 px-3 text-right">{formatINR(o.amount)}</td>
                  <td className="py-2 px-3 text-slate-500">{o.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
