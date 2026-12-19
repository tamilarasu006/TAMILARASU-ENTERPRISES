import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell,
} from 'recharts';
import { IndianRupee, Receipt, AlertCircle, XCircle, RotateCcw, Percent, Landmark, ShieldAlert } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatCompactINR, formatINR } from '../../../components/bi/formatters';

export default function FinancialAnalytics({ data }) {
  if (!data) return null;
  const { kpis, taxBreakdown, collectionTrends, receivablesAging, invoiceStatuses, currencyBreakdown, customerPaymentBehavior, profitability, meta } = data;

  const gstData = [
    { name: 'CGST', value: taxBreakdown?.cgst || 0 },
    { name: 'SGST', value: taxBreakdown?.sgst || 0 },
    { name: 'IGST', value: taxBreakdown?.igst || 0 },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <div>
          <p className="font-semibold">Financial Governance Notice</p>
          <p className="mt-0.5">{meta?.importantNote}</p>
          <p className="mt-0.5 text-amber-800">{meta?.profitabilityNote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Invoiced" metric={kpis.totalInvoiced} icon={Receipt} accent="blue" />
        <KpiCard title="Payments Received (Actual)" metric={kpis.paymentsReceived} icon={IndianRupee} accent="emerald" />
        <KpiCard title="Outstanding Invoices" metric={kpis.outstandingInvoiceValue} icon={AlertCircle} accent="rose" />
        <KpiCard title="Collection Rate" metric={kpis.collectionRate} icon={Percent} accent="cyan" />
        <KpiCard title="Pending Payments" metric={kpis.pendingPayments} icon={AlertCircle} accent="amber" />
        <KpiCard title="Failed Payments" metric={kpis.failedPayments} icon={XCircle} accent="rose" />
        <KpiCard title="Refunded Amounts" metric={kpis.refundedAmounts} icon={RotateCcw} accent="slate" />
        <KpiCard title="Total GST / Tax" metric={kpis.totalTax} icon={Landmark} accent="violet" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Invoiced vs Payments Collected"
          subtitle="Side-by-side comparison — invoices are never treated as paid"
          empty={!collectionTrends?.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={collectionTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="invoiced" name="Invoiced" fill="#102A43" radius={[4, 4, 0, 0]} />
              <Bar dataKey="collected" name="Payments Collected" fill="#16865D" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Receivables Aging"
          subtitle="Unpaid invoice balance grouped by age"
          empty={!receivablesAging?.some((r) => r.amount > 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={receivablesAging}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="amount" name="Balance Due" fill="#dc2626" radius={[6, 6, 0, 0]} barSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="GST / Tax Breakdown" subtitle={`Total Tax: ${formatINR(taxBreakdown?.totalTax)}`} empty={!gstData.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={gstData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={3}>
                {gstData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => formatINR(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Invoice Status Analysis" empty={!invoiceStatuses?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={invoiceStatuses}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="status" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="amount" fill="#1D5B79" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#102A43]">Currency & Profitability Status</h3>
            <p className="text-xs text-slate-500 mt-1">Recorded multi-currency invoices</p>
            <div className="mt-3 space-y-2">
              {(currencyBreakdown || []).length === 0 ? (
                <p className="text-xs text-slate-400">No invoices found.</p>
              ) : (
                currencyBreakdown.map((c) => (
                  <div key={c.currency} className="flex justify-between text-xs bg-[#F2F6F3] px-3 py-2 rounded-lg">
                    <span className="font-semibold text-[#263238]">{c.currency} ({c.count})</span>
                    <span className="text-slate-600">{Number(c.invoiced).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
            <p className="font-semibold text-[#263238]">Recorded Procurement Cost: {formatINR(profitability?.procurementCostRecorded)}</p>
            <p className="text-slate-500 mt-1">{profitability?.reason}</p>
          </div>
        </div>
      </div>

      {customerPaymentBehavior?.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
          <h3 className="text-sm font-bold text-[#102A43] mb-3">Customer Payment Behavior</h3>
          <table className="w-full text-xs min-w-[600px]">
            <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3 text-left">Customer</th>
                <th className="py-2 px-3 text-right">Invoices</th>
                <th className="py-2 px-3 text-right">Invoiced</th>
                <th className="py-2 px-3 text-right">Paid</th>
                <th className="py-2 px-3 text-right">Outstanding</th>
                <th className="py-2 px-3 text-right">Payment Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customerPaymentBehavior.map((c) => (
                <tr key={c.customerId} className="hover:bg-[#F2F6F3]">
                  <td className="py-2 px-3 font-medium text-[#263238]">{c.name}</td>
                  <td className="py-2 px-3 text-right">{c.invoiceCount}</td>
                  <td className="py-2 px-3 text-right">{formatINR(c.invoiced)}</td>
                  <td className="py-2 px-3 text-right text-[#16865D] font-medium">{formatINR(c.paid)}</td>
                  <td className="py-2 px-3 text-right text-rose-700 font-semibold">{formatINR(c.outstanding)}</td>
                  <td className="py-2 px-3 text-right">{c.onTimeScore}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
