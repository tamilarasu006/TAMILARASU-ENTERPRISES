import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, TrendingUp, Landmark, Users, Package, Sprout, Tractor,
  FileText, ShoppingBag, Ship, Sparkles, FileBarChart2, BellRing, Settings,
  Menu, X, Megaphone,
} from 'lucide-react';
import { biGet } from '../../services/biApi';
import GlobalFilterBar from '../../components/bi/GlobalFilterBar';
import { LoadingState, ErrorState } from '../../components/bi/ChartCard';
import ExecutiveOverview from './sections/ExecutiveOverview';
import SalesAnalytics from './sections/SalesAnalytics';
import FinancialAnalytics from './sections/FinancialAnalytics';
import CustomerAnalytics from './sections/CustomerAnalytics';
import ProductAnalytics from './sections/ProductAnalytics';
import ProcurementFarmerAnalytics from './sections/ProcurementFarmerAnalytics';
import QuotationAnalytics from './sections/QuotationAnalytics';
import OrderAnalytics from './sections/OrderAnalytics';
import ShipmentExportAnalytics from './sections/ShipmentExportAnalytics';
import AiInsightsView from './sections/AiInsightsView';
import ReportsCenter from './sections/ReportsCenter';
import AlertsView from './sections/AlertsView';
import BiSettingsView from './sections/BiSettingsView';

const SECTIONS = [
  { key: 'executive', label: 'Executive Overview', icon: LayoutDashboard, endpoint: '/executive', module: 'executive' },
  { key: 'sales', label: 'Sales Analytics', icon: TrendingUp, endpoint: '/sales', module: 'sales' },
  { key: 'financial', label: 'Financial Analytics', icon: Landmark, endpoint: '/financial', module: 'financial' },
  { key: 'customers', label: 'Customer Intelligence', icon: Users, endpoint: '/customers', module: 'customers' },
  { key: 'products', label: 'Product Intelligence', icon: Package, endpoint: '/products', module: 'products' },
  { key: 'procurement', label: 'Procurement Intelligence', icon: Sprout, endpoint: '/procurement', module: 'procurement' },
  { key: 'farmers', label: 'Farmer Analytics', icon: Tractor, endpoint: '/farmers', module: 'farmers' },
  { key: 'quotations', label: 'Quotation Analytics', icon: FileText, endpoint: '/quotations', module: 'quotations' },
  { key: 'orders', label: 'Order Analytics', icon: ShoppingBag, endpoint: '/orders', module: 'orders' },
  { key: 'shipments', label: 'Export & Shipment', icon: Ship, endpoint: '/shipments', module: 'shipments' },
  { key: 'marketing', label: 'Marketing & Growth', icon: Megaphone, endpoint: '/marketing', module: 'marketing' },
  { key: 'ai-insights', label: 'AI Business Analyst', icon: Sparkles, endpoint: '/ai-insights', module: 'ai_insights' },
  { key: 'reports', label: 'Reports & Downloads', icon: FileBarChart2, endpoint: null, module: 'reports' },
  { key: 'alerts', label: 'Business Alerts', icon: BellRing, endpoint: '/alerts', module: 'alerts' },
  { key: 'settings', label: 'BI Settings', icon: Settings, endpoint: '/settings', module: 'settings' },
];

const DEFAULT_FILTERS = {
  datePreset: 'allTime',
  startDate: '',
  endDate: '',
  granularity: 'monthly',
  productId: '',
  category: '',
  customerId: '',
  farmerId: '',
  orderStatus: '',
  paymentStatus: '',
  shipmentStatus: '',
  location: '',
  country: '',
  currency: '',
};

export default function BusinessIntelligence() {
  const { section } = useParams();
  const navigate = useNavigate();
  const activeKey = section || 'executive';

  const [permissions, setPermissions] = useState(null);
  const [filterOptions, setFilterOptions] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Load permissions + global dropdown options once
  useEffect(() => {
    Promise.all([biGet('/permissions'), biGet('/filters')])
      .then(([permRes, optRes]) => {
        setPermissions(permRes.data);
        setFilterOptions(optRes.data);
      })
      .catch((err) => {
        setError(err.response?.data?.error?.message || err.response?.data?.message || 'Access denied or failed to initialize Master BI.');
        setLoading(false);
      });
  }, []);

  const activeConfig = SECTIONS.find((s) => s.key === activeKey) || SECTIONS[0];

  const loadSectionData = useCallback(async (forceRefresh = false) => {
    if (!permissions) return;
    if (!permissions.modules?.includes(activeConfig.module)) {
      setError(`Your role (${permissions.role}) does not have permission to view ${activeConfig.label}.`);
      setData(null);
      setLoading(false);
      return;
    }
    if (!activeConfig.endpoint) {
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await biGet(activeConfig.endpoint, {
        ...filters,
        ...(forceRefresh ? { refresh: 'true' } : {}),
      });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || `Failed to load ${activeConfig.label}.`);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [permissions, activeConfig, filters]);

  useEffect(() => {
    loadSectionData(false);
  }, [loadSectionData]);

  const allowedSections = permissions
    ? SECTIONS.filter((s) => permissions.modules?.includes(s.module))
    : SECTIONS;

  const goSection = (key) => {
    setSidebarOpen(false);
    navigate(key === 'executive' ? '/business-intelligence' : `/business-intelligence/${key}`);
  };

  const renderSection = () => {
    if (error) return <ErrorState message={error} onRetry={() => loadSectionData(true)} />;
    if (activeConfig.key === 'reports') return <ReportsCenter filters={filters} />;
    if (loading) return <LoadingState label={`Loading ${activeConfig.label}...`} />;
    switch (activeConfig.key) {
      case 'executive': return <ExecutiveOverview data={data} />;
      case 'sales': return <SalesAnalytics data={data} />;
      case 'financial': return <FinancialAnalytics data={data} />;
      case 'customers': return <CustomerAnalytics data={data} />;
      case 'products': return <ProductAnalytics data={data} />;
      case 'procurement': return <ProcurementFarmerAnalytics data={data} mode="procurement" />;
      case 'farmers': return <ProcurementFarmerAnalytics data={data} mode="farmers" />;
      case 'quotations': return <QuotationAnalytics data={data} />;
      case 'orders': return <OrderAnalytics data={data} />;
      case 'shipments': return <ShipmentExportAnalytics data={data} />;
      case 'marketing':
        return (
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
              <strong>Integration Notice:</strong> {data?.meta?.unconfiguredNote}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase text-slate-500">Contact Enquiries</p>
                <p className="text-3xl font-bold text-[#102A43] mt-1">{data?.kpis?.enquirySubmissions?.value ?? 0}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase text-slate-500">Unread Enquiries</p>
                <p className="text-3xl font-bold text-amber-600 mt-1">{data?.kpis?.unreadEnquiries?.value ?? 0}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase text-slate-500">New Customer Signups</p>
                <p className="text-3xl font-bold text-[#16865D] mt-1">{data?.kpis?.newRegistrations?.value ?? 0}</p>
              </div>
            </div>
          </div>
        );
      case 'ai-insights': return <AiInsightsView data={data} filters={filters} />;
      case 'alerts':
        return (
          <AlertsView
            data={data}
            canManageSettings={permissions?.modules?.includes('settings')}
            onReload={() => loadSectionData(true)}
          />
        );
      case 'settings': return <BiSettingsView data={data} onReload={() => loadSectionData(true)} />;
      default: return <ExecutiveOverview data={data} />;
    }
  };

  return (
    <div className="-m-8 min-h-[calc(100vh-64px)] bg-[#F2F6F3] flex relative">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#102A43]/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 lg:top-0 left-0 z-40 h-screen lg:h-auto lg:min-h-[calc(100vh-64px)] w-64 bg-[#102A43] text-slate-200 flex flex-col shrink-0 transition-transform print:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-[#D4A64A] font-bold">Tamilarasu Enterprises</p>
            <h1 className="text-sm font-extrabold text-white">Master BI Platform</h1>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {allowedSections.map((item) => {
            const Icon = item.icon;
            const isActive = activeConfig.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => goSection(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  isActive
                    ? 'bg-[#16865D] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-[#163452] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {permissions && (
          <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400">
            Role: <span className="text-emerald-400 font-semibold">{permissions.role}</span>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-white border border-slate-200 text-[#263238] print:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#102A43] tracking-tight">{activeConfig.label}</h2>
              <p className="text-xs text-slate-500">Live enterprise analytics powered by TAMILARASU ENTERPRISES operational data</p>
            </div>
          </div>
        </div>

        {!['settings', 'alerts'].includes(activeConfig.key) && (
          <GlobalFilterBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
            onRefresh={() => loadSectionData(true)}
            filterOptions={filterOptions}
            loading={loading}
          />
        )}

        {renderSection()}
      </div>
    </div>
  );
}
