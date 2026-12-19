import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Users, UserPlus, UserCheck, UserX, Repeat, Percent, IndianRupee, ShoppingCart } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatINR } from '../../../components/bi/formatters';

export default function CustomerAnalytics({ data }) {
  if (!data) return null;
  const { kpis, segments, acquisitionTrend, byLocation, topCustomers, meta } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Customers" metric={kpis.totalCustomers} icon={Users} accent="blue" />
        <KpiCard title="New Customers" metric={kpis.newCustomers} icon={UserPlus} accent="emerald" />
        <KpiCard title="Active Customers" metric={kpis.activeCustomers} icon={UserCheck} accent="cyan" />
        <KpiCard title="Inactive (>90d)" metric={kpis.inactiveCustomers} icon={UserX} accent="amber" />
        <KpiCard title="Repeat Customers" metric={kpis.repeatCustomers} icon={Repeat} accent="violet" />
        <KpiCard title="Retention Rate" metric={kpis.retentionRate} icon={Percent} accent="emerald" />
        <KpiCard title="Purchase Frequency" metric={kpis.purchaseFrequency} icon={ShoppingCart} accent="blue" />
        <KpiCard title="Avg Customer Spend (LTV)" metric={kpis.avgCustomerSpending} icon={IndianRupee} accent="violet" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Customer Segmentation" subtitle={`High-Value threshold: ${formatINR(meta?.highValueThreshold)}`} empty={!segments?.some((s) => s.count > 0)}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={segments.filter((s) => s.count > 0)} dataKey="count" nameKey="segment" innerRadius={48} outerRadius={82} paddingAngle={2}>
                {segments.filter((s) => s.count > 0).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Customer Acquisition Trend" empty={!acquisitionTrend?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={acquisitionTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="count" name="New Customers" stroke="#16865D" fill="#E6F4EE" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Customer Distribution by Location" empty={!byLocation?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byLocation.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="location" width={95} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="customers" fill="#102A43" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#102A43]">Top Customers & Segments</h3>
          {meta?.piiProtected && (
            <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">PII masked for your role</span>
          )}
        </div>
        <table className="w-full text-xs min-w-[700px]">
          <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Customer</th>
              <th className="py-2 px-3 text-left">Contact</th>
              <th className="py-2 px-3 text-left">Location</th>
              <th className="py-2 px-3 text-left">Segment</th>
              <th className="py-2 px-3 text-right">Orders</th>
              <th className="py-2 px-3 text-right">Total Spend (LTV)</th>
              <th className="py-2 px-3 text-right">Avg Order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(topCustomers || []).map((c) => (
              <tr key={c.id} className="hover:bg-[#F2F6F3]">
                <td className="py-2 px-3">
                  <div className="font-semibold text-[#263238]">{c.name}</div>
                  <div className="text-[11px] text-slate-400">{c.company}</div>
                </td>
                <td className="py-2 px-3 text-slate-500">{c.email}</td>
                <td className="py-2 px-3 text-slate-600">{c.location}</td>
                <td className="py-2 px-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F4EE] text-[#16865D]">{c.segment}</span>
                </td>
                <td className="py-2 px-3 text-right">{c.orderCount}</td>
                <td className="py-2 px-3 text-right font-semibold text-[#16865D]">{formatINR(c.totalSpend)}</td>
                <td className="py-2 px-3 text-right">{formatINR(c.avgOrderValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
