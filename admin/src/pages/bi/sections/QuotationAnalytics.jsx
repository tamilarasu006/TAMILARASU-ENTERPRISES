import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { FileText, Clock, CheckCircle2, XCircle, Hourglass, Percent, IndianRupee, ArrowRightCircle } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatINR, formatLabel } from '../../../components/bi/formatters';

export default function QuotationAnalytics({ data }) {
  if (!data) return null;
  const { kpis, funnel, byStatus, byCustomer, byProduct, lostQuotations } = data;
  const maxFunnel = Math.max(1, ...(funnel || []).map((f) => f.count));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Quotations" metric={kpis.totalQuotations} icon={FileText} accent="blue" />
        <KpiCard title="Pending Quotes" metric={kpis.pendingQuotations} icon={Clock} accent="amber" />
        <KpiCard title="Accepted Quotes" metric={kpis.acceptedQuotations} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Converted to Orders" metric={kpis.convertedQuotations} icon={ArrowRightCircle} accent="cyan" />
        <KpiCard title="Conversion Rate" metric={kpis.conversionRate} icon={Percent} accent="emerald" />
        <KpiCard title="Avg Quote Value" metric={kpis.avgQuotationValue} icon={IndianRupee} accent="violet" />
        <KpiCard title="Avg Response Time" metric={kpis.avgResponseHours} icon={Hourglass} accent="blue" />
        <KpiCard title="Rejected / Expired" metric={kpis.rejectedQuotations} icon={XCircle} accent="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Funnel Visualization */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-slate-900">Quotation Conversion Funnel</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Generated → Sent → Viewed → Negotiation → Accepted → Order</p>
          <div className="space-y-2.5">
            {(funnel || []).map((stage, i) => {
              const pct = Math.max(4, Math.round((stage.count / maxFunnel) * 100));
              return (
                <div key={stage.stage}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{stage.stage}</span>
                    <span className="text-slate-600 font-bold">{stage.count}</span>
                  </div>
                  <div className="w-full h-6 bg-slate-100 rounded-lg overflow-hidden">
                    <div
                      className="h-full rounded-lg transition-all"
                      style={{
                        width: `${stage.count === 0 ? 0 : pct}%`,
                        backgroundColor: stage.stage.includes('Rejected') ? '#dc2626' : CHART_COLORS[i % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <ChartCard title="Quotation Status Breakdown" empty={!byStatus?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={byStatus.map((s) => ({ ...s, label: formatLabel(s.status) }))} dataKey="count" nameKey="label" innerRadius={50} outerRadius={84} paddingAngle={2}>
                {byStatus.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Product-Wise Quotation Demand" empty={!byProduct?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byProduct.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="quotes" name="Quotations" fill="#7c3aed" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Customer Quotation Performance</h3>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3 text-left">Customer</th>
                <th className="py-2 px-3 text-right">Quotes</th>
                <th className="py-2 px-3 text-right">Accepted</th>
                <th className="py-2 px-3 text-right">Conv %</th>
                <th className="py-2 px-3 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(byCustomer || []).length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-slate-400">No quotations found.</td></tr>
              ) : (
                byCustomer.map((c) => (
                  <tr key={c.customerId} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-medium text-slate-800">{c.name}</td>
                    <td className="py-2 px-3 text-right">{c.total}</td>
                    <td className="py-2 px-3 text-right text-emerald-700 font-medium">{c.accepted}</td>
                    <td className="py-2 px-3 text-right">{c.conversionRate}%</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatINR(c.value)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {lostQuotations?.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Lost Quotations (Rejected / Expired / Cancelled)</h3>
          <table className="w-full text-xs min-w-[540px]">
            <thead className="bg-rose-50 text-rose-800 uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3 text-left">Quote #</th>
                <th className="py-2 px-3 text-left">Customer</th>
                <th className="py-2 px-3 text-left">Status</th>
                <th className="py-2 px-3 text-right">Value</th>
                <th className="py-2 px-3 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lostQuotations.map((q) => (
                <tr key={q.quotationNumber}>
                  <td className="py-2 px-3 font-semibold">{q.quotationNumber}</td>
                  <td className="py-2 px-3">{q.customer}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-semibold">{q.status}</span></td>
                  <td className="py-2 px-3 text-right">{formatINR(q.value)}</td>
                  <td className="py-2 px-3 text-right text-slate-500">{new Date(q.date).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
