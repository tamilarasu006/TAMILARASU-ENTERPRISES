import React from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from 'recharts';
import {
  IndianRupee, ShoppingBag, Users, UserCheck, Package, FileText, Percent,
  Sprout, Tractor, Wallet, TrendingUp, AlertCircle, Clock, Ship, Activity,
} from 'lucide-react';
import KpiCard from '../../../components/bi/KpiCard';
import ChartCard from '../../../components/bi/ChartCard';
import { CHART_COLORS, formatCompactINR, formatINR, formatLabel } from '../../../components/bi/formatters';

export default function ExecutiveOverview({ data }) {
  if (!data) return null;
  const { kpis, charts, meta } = data;

  return (
    <div className="space-y-6">
      {/* Methodology Banner */}
      <div className="bg-[#E6F4EE]/70 border border-[#D9E2DC] rounded-xl px-4 py-3 text-xs text-[#102A43] flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold">Executive Period:</span> {meta?.period}
          {meta?.previousPeriod && <span className="text-[#16865D] ml-2">• Compared vs {meta.previousPeriod}</span>}
        </div>
        <div className="text-[#16865D]">
          Revenue reflects actual <strong>Payment</strong> records. Expenses & Net Profit are hidden until cost/expense ledgers exist.
        </div>
      </div>

      {/* All 15 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard title="Total Revenue (Collected)" metric={kpis.totalRevenue} icon={IndianRupee} accent="emerald" />
        <KpiCard title="Total Sales (Orders)" metric={kpis.totalSales} icon={TrendingUp} accent="blue" />
        <KpiCard title="Total Orders" metric={kpis.totalOrders} icon={ShoppingBag} accent="blue" />
        <KpiCard title="Total Customers" metric={kpis.totalCustomers} icon={Users} accent="violet" />
        <KpiCard title="Active Customers" metric={kpis.activeCustomers} icon={UserCheck} accent="emerald" />
        <KpiCard title="Total Products" metric={kpis.totalProducts} icon={Package} accent="cyan" />
        <KpiCard title="Total Quotations" metric={kpis.totalQuotations} icon={FileText} accent="violet" />
        <KpiCard title="Quotation Conversion" metric={kpis.quotationConversionRate} icon={Percent} accent="emerald" />
        <KpiCard title="Total Procurement" metric={kpis.totalProcurementValue} icon={Sprout} accent="amber" />
        <KpiCard title="Farmer Suppliers" metric={kpis.totalFarmerSuppliers} icon={Tractor} accent="emerald" />
        <KpiCard title="Total Expenses" metric={kpis.totalExpenses} icon={Wallet} accent="slate" />
        <KpiCard title="Net Profit" metric={kpis.netProfit} icon={Activity} accent="slate" />
        <KpiCard title="Outstanding Payments" metric={kpis.outstandingPayments} icon={AlertCircle} accent="rose" />
        <KpiCard title="Pending Orders" metric={kpis.pendingOrders} icon={Clock} accent="amber" />
        <KpiCard title="Active Shipments" metric={kpis.activeShipments} icon={Ship} accent="cyan" />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <ChartCard
            title="Sales Revenue Trend"
            subtitle={`Non-cancelled order value grouped by time bucket (${meta?.period})`}
            empty={!charts?.revenueTrend?.length}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.revenueTrend}>
                <defs>
                  <linearGradient id="biSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#102A43" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#102A43" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => [formatINR(v), 'Sales']} contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Area type="monotone" dataKey="sales" stroke="#102A43" strokeWidth={2.5} fill="url(#biSalesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <ChartCard
          title="Order Status Distribution"
          subtitle="Breakdown across lifecycle stages"
          empty={!charts?.orderStatusDistribution?.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={charts.orderStatusDistribution.map((d) => ({ ...d, label: formatLabel(d.status) }))}
                dataKey="count"
                nameKey="label"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={2}
              >
                {charts.orderStatusDistribution.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Top Revenue Products"
          subtitle="Ranked by OrderItem subtotal"
          empty={!charts?.topProducts?.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.topProducts} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [formatINR(v), 'Revenue']} contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              <Bar dataKey="revenue" fill="#16865D" radius={[0, 6, 6, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Quotation Status Overview"
          subtitle="Active & closed quotation pipeline"
          empty={!charts?.quotationStatusDistribution?.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.quotationStatusDistribution.map((d) => ({ ...d, label: formatLabel(d.status) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              <Bar dataKey="count" fill="#1D5B79" radius={[6, 6, 0, 0]} barSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}
