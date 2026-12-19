import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Ship, Globe, Clock, CheckCircle2, AlertTriangle, IndianRupee, FileCheck, Percent, Timer } from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatCompactINR, formatINR, formatLabel } from '../../../components/bi/formatters';

export default function ShipmentExportAnalytics({ data }) {
  if (!data) return null;
  const { kpis, byStatus, byDestination, byProduct, documentStatus, delayedShipments, meta } = data;

  return (
    <div className="space-y-6">
      <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl px-4 py-2.5 text-xs text-cyan-900">
        <strong>Export Verification Rule:</strong> {meta?.exportRule}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard title="Export Orders" metric={kpis.totalExportOrders} icon={Globe} accent="blue" />
        <KpiCard title="Total Shipments" metric={kpis.totalShipments} icon={Ship} accent="cyan" />
        <KpiCard title="Export Revenue" metric={kpis.exportRevenue} icon={IndianRupee} accent="emerald" />
        <KpiCard title="Pending Shipments" metric={kpis.pendingShipments} icon={Clock} accent="amber" />
        <KpiCard title="Delivered Shipments" metric={kpis.completedShipments} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Delayed Shipments" metric={kpis.delayedShipments} icon={AlertTriangle} accent="rose" />
        <KpiCard title="Fulfilment Rate" metric={kpis.fulfilmentRate} icon={Percent} accent="emerald" />
        <KpiCard title="Doc Completeness" metric={kpis.docCompletenessRate} icon={FileCheck} accent="violet" />
        <KpiCard title="Avg Transit Time" metric={kpis.avgProcessingDays} icon={Timer} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Shipment Status Distribution" empty={!byStatus?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={byStatus.map((s) => ({ ...s, label: formatLabel(s.status) }))} dataKey="count" nameKey="label" innerRadius={48} outerRadius={82} paddingAngle={2}>
                {byStatus.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Destination Country Revenue" empty={!byDestination?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byDestination.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="country" width={95} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#0891b2" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Export Documents Uploaded" empty={!documentStatus?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={documentStatus.map((d) => ({ ...d, label: formatLabel(d.type) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Geographic Destination Heatmap Summary</h3>
          {(byDestination || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No shipment destinations recorded yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {byDestination.map((d) => {
                const maxRev = Math.max(1, ...byDestination.map((x) => x.revenue));
                const intensity = Math.max(0.12, d.revenue / maxRev);
                return (
                  <div
                    key={d.country}
                    className="rounded-xl p-3 border border-cyan-200/70"
                    style={{ backgroundColor: `rgba(8, 145, 178, ${intensity * 0.28})` }}
                  >
                    <p className="text-xs font-bold text-slate-900 truncate">{d.country}</p>
                    <p className="text-[11px] text-slate-700 mt-0.5">{d.shipments} shipment(s) • {d.delivered} delivered</p>
                    <p className="text-xs font-extrabold text-cyan-900 mt-1">{formatINR(d.revenue)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Delayed Shipments (Past ETA)</h3>
          {(delayedShipments || []).length === 0 ? (
            <p className="text-xs text-emerald-700 font-medium py-8 text-center">All active shipments are within ETA.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-rose-50 text-rose-800 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-3 text-left">Shipment #</th>
                  <th className="py-2 px-3 text-left">Order #</th>
                  <th className="py-2 px-3 text-left">Destination</th>
                  <th className="py-2 px-3 text-right">Days Past ETA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {delayedShipments.map((s) => (
                  <tr key={s.shipmentNumber}>
                    <td className="py-2 px-3 font-semibold">{s.shipmentNumber}</td>
                    <td className="py-2 px-3">{s.orderNumber}</td>
                    <td className="py-2 px-3">{s.destination}</td>
                    <td className="py-2 px-3 text-right font-bold text-rose-700">{s.daysDelayed}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {byProduct?.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 overflow-auto">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Top Exported Products</h3>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3 text-left">Product</th>
                <th className="py-2 px-3 text-left">Category</th>
                <th className="py-2 px-3 text-right">Qty Exported</th>
                <th className="py-2 px-3 text-right">Order Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byProduct.map((p) => (
                <tr key={p.product}>
                  <td className="py-2 px-3 font-medium text-slate-800">{p.product}</td>
                  <td className="py-2 px-3 text-slate-500">{p.category}</td>
                  <td className="py-2 px-3 text-right">{p.quantity}</td>
                  <td className="py-2 px-3 text-right font-semibold text-emerald-700">{formatINR(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
