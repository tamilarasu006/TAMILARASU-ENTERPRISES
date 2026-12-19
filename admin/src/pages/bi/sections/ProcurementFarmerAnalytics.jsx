import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Sprout, CheckCircle2, Clock, PackageCheck, XCircle, MailCheck, FileSpreadsheet, IndianRupee, Percent, Award } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatCompactINR, formatINR } from '../../../components/bi/formatters';

export default function ProcurementFarmerAnalytics({ data, mode = 'procurement' }) {
  if (!data) return null;
  const { kpis, byProduct, byDistrict, byState, qualityBreakdown, frequentlyRejectedProducts, farmerLeaderboard, meta } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Registered Farmers" metric={kpis.totalRegisteredFarmers} icon={Sprout} accent="emerald" />
        <KpiCard title="Verified Farmers" metric={kpis.verifiedFarmers} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Pending Verification" metric={kpis.pendingVerification} icon={Clock} accent="amber" />
        <KpiCard title="Total Procurement" metric={kpis.totalProcurementValue} icon={IndianRupee} accent="blue" />
        <KpiCard title="Purchase Orders" metric={kpis.totalPurchaseOrders} icon={FileSpreadsheet} accent="violet" />
        <KpiCard title="Product Submissions" metric={kpis.totalSubmissions} icon={PackageCheck} accent="cyan" />
        <KpiCard title="Approved Products" metric={kpis.approvedProducts} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Rejected Products" metric={kpis.rejectedProducts} icon={XCircle} accent="rose" />
        <KpiCard title="Enquiry Response Rate" metric={kpis.enquiryResponseRate} icon={MailCheck} accent="blue" />
        <KpiCard title="PO Rejection Rate" metric={kpis.procurementRejectionRate} icon={Percent} accent="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Procurement by Product" empty={!byProduct?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byProduct.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="product" width={100} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="value" fill="#059669" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={mode === 'farmers' ? 'Procurement by State' : 'Procurement by District'} empty={!(mode === 'farmers' ? byState : byDistrict)?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(mode === 'farmers' ? byState : byDistrict).slice(0, 8)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey={mode === 'farmers' ? 'state' : 'district'} tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="value" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Product Quality Grade Distribution" subtitle={`Organic Share: ${kpis.organicSharePercent?.value ?? 0}%`} empty={!qualityBreakdown?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={qualityBreakdown} dataKey="count" nameKey="grade" innerRadius={46} outerRadius={80} paddingAngle={2}>
                {qualityBreakdown.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {frequentlyRejectedProducts?.length > 0 && (
        <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-rose-900 mb-2">Frequently Rejected Farmer Submissions</h3>
          <div className="flex flex-wrap gap-2">
            {frequentlyRejectedProducts.map((r) => (
              <span key={r.product} className="px-3 py-1 bg-white border border-rose-200 rounded-full text-xs text-rose-800 font-medium">
                {r.product}: <strong>{r.rejections}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" /> Farmer Performance & Reliability Leaderboard
          </h3>
          {meta?.piiProtected && (
            <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">Farmer contact info masked</span>
          )}
        </div>
        <table className="w-full text-xs min-w-[780px]">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Farmer / Farm</th>
              <th className="py-2 px-3 text-left">Location</th>
              <th className="py-2 px-3 text-left">Status</th>
              <th className="py-2 px-3 text-right">Submissions</th>
              <th className="py-2 px-3 text-right">Approval %</th>
              <th className="py-2 px-3 text-right">POs (Done)</th>
              <th className="py-2 px-3 text-right">Procurement Value</th>
              <th className="py-2 px-3 text-right">Reliability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(farmerLeaderboard || []).length === 0 ? (
              <tr><td colSpan={8} className="py-6 text-center text-slate-400">No farmer records found.</td></tr>
            ) : (
              farmerLeaderboard.map((f) => (
                <tr key={f.farmerId} className="hover:bg-slate-50">
                  <td className="py-2 px-3">
                    <div className="font-semibold text-slate-800">{f.name}</div>
                    <div className="text-[11px] text-slate-400">{f.farmName}</div>
                  </td>
                  <td className="py-2 px-3 text-slate-600">{f.location}</td>
                  <td className="py-2 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      f.verificationStatus === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' :
                      f.verificationStatus === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                    }`}>{f.verificationStatus}</span>
                  </td>
                  <td className="py-2 px-3 text-right">{f.submissions}</td>
                  <td className="py-2 px-3 text-right">{f.approvalRate}%</td>
                  <td className="py-2 px-3 text-right">{f.poCount} ({f.completedPOs})</td>
                  <td className="py-2 px-3 text-right font-semibold text-emerald-700">{formatINR(f.procurementValue)}</td>
                  <td className="py-2 px-3 text-right">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 font-bold">{f.reliabilityScore}/100</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
