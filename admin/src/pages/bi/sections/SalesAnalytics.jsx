import React from 'react';
import {
  ResponsiveContainer, ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, PieChart, Pie, Cell,
} from 'recharts';
import { TrendingUp, ShoppingBag, DollarSign, Percent, XCircle, Activity } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatCompactINR, formatINR } from '../../../components/bi/formatters';

export default function SalesAnalytics({ data }) {
  if (!data) return null;
  const { kpis, timeSeries, byProduct, lowPerformingProducts, byCategory, byCustomer, byLocation, byChannel, meta } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard title="Total Sales" metric={kpis.totalSales} icon={DollarSign} accent="blue" />
        <KpiCard title="Valid Orders" metric={kpis.totalOrders} icon={ShoppingBag} accent="emerald" />
        <KpiCard title="Avg Order Value" metric={kpis.averageOrderValue} icon={TrendingUp} accent="violet" />
        <KpiCard title="Conversion Rate" metric={kpis.orderConversionRate} icon={Percent} accent="cyan" />
        <KpiCard title="Sales Growth" metric={kpis.salesGrowthPercent} icon={Activity} accent="emerald" />
        <KpiCard title="Cancelled Orders" metric={kpis.cancelledOrders} icon={XCircle} accent="rose" />
      </div>

      {meta?.returnsNote && (
        <div className="bg-[#F2F6F3] border border-slate-200 rounded-lg px-4 py-2 text-xs text-slate-600">
          Note: {meta.returnsNote}
        </div>
      )}

      <ChartCard
        title={`Revenue & Order Trend (${meta?.granularity})`}
        subtitle="Bars show order count; line shows sales value"
        empty={!timeSeries?.length}
        heightClass="h-80"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={timeSeries}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="left" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(val, name) => [name === 'sales' || name === 'aov' ? formatINR(val) : val, name]} contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar yAxisId="right" dataKey="orders" name="Orders" fill="#CBD5E1" radius={[4, 4, 0, 0]} barSize={28} />
            <Line yAxisId="left" type="monotone" dataKey="sales" name="Sales (INR)" stroke="#102A43" strokeWidth={2.5} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Sales by Category" empty={!byCategory?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={byCategory} dataKey="sales" nameKey="category" innerRadius={48} outerRadius={82} paddingAngle={2}>
                {byCategory.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Sales by Channel" subtitle="Direct Order vs Converted Quotation" empty={!byChannel?.some((c) => c.orders > 0)}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byChannel}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="channel" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="sales" fill="#16865D" radius={[6, 6, 0, 0]} barSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Sales by Location" empty={!byLocation?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byLocation.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="location" width={95} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="sales" fill="#2E7D6F" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Top-Selling Products" empty={!byProduct?.length}>
          <div className="overflow-auto h-full">
            <table className="w-full text-xs">
              <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-3 text-left">Product</th>
                  <th className="py-2 px-3 text-left">Category</th>
                  <th className="py-2 px-3 text-right">Units</th>
                  <th className="py-2 px-3 text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byProduct.map((p) => (
                  <tr key={p.productId} className="hover:bg-[#F2F6F3]">
                    <td className="py-2 px-3 font-medium text-[#263238]">{p.name}</td>
                    <td className="py-2 px-3 text-slate-500">{p.category}</td>
                    <td className="py-2 px-3 text-right">{p.unitsSold}</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#16865D]">{formatINR(p.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="Top Customers by Sales" empty={!byCustomer?.length}>
          <div className="overflow-auto h-full">
            <table className="w-full text-xs">
              <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-3 text-left">Customer</th>
                  <th className="py-2 px-3 text-right">Orders</th>
                  <th className="py-2 px-3 text-right">Total Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byCustomer.map((c) => (
                  <tr key={c.customerId} className="hover:bg-[#F2F6F3]">
                    <td className="py-2 px-3 font-medium text-[#263238]">{c.name}</td>
                    <td className="py-2 px-3 text-right">{c.orders}</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#16865D]">{formatINR(c.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      {lowPerformingProducts?.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-[#102A43] mb-3">Low-Performing Products (Lowest Sales in Period)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {lowPerformingProducts.slice(0, 5).map((p) => (
              <div key={p.productId} className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/70 text-xs">
                <p className="font-semibold text-[#263238] truncate">{p.name}</p>
                <p className="text-slate-500 mt-0.5">{p.category}</p>
                <p className="mt-1 font-bold text-amber-800">{formatINR(p.sales)} • {p.unitsSold} units</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
