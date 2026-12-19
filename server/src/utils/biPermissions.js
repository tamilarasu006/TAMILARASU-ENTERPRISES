/**
 * Role-Based Access Control (RBAC) matrix and PII governance helpers for Master BI.
 * Enforced server-side on EVERY /api/bi/* route.
 */

const BI_MODULES = {
  EXECUTIVE: 'executive',
  SALES: 'sales',
  FINANCIAL: 'financial',
  CUSTOMERS: 'customers',
  PRODUCTS: 'products',
  PROCUREMENT: 'procurement',
  FARMERS: 'farmers',
  QUOTATIONS: 'quotations',
  ORDERS: 'orders',
  SHIPMENTS: 'shipments',
  MARKETING: 'marketing',
  AI_INSIGHTS: 'ai_insights',
  REPORTS: 'reports',
  ALERTS: 'alerts',
  SETTINGS: 'settings',
};

const ALL_MODULES = Object.values(BI_MODULES);

const INTERNAL_BI_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'SALES_ADMIN',
  'ACCOUNTS_ADMIN',
  'FINANCE_ADMIN',
  'ORDER_ADMIN',
  'SHIPPING_ADMIN',
  'PROCUREMENT_ADMIN',
];

/**
 * Explicit module permissions per role.
 * FARMER and CUSTOMER are intentionally excluded (zero access).
 */
const ROLE_MODULE_ACCESS = {
  SUPER_ADMIN: ALL_MODULES,
  ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.SALES,
    BI_MODULES.CUSTOMERS,
    BI_MODULES.PRODUCTS,
    BI_MODULES.PROCUREMENT,
    BI_MODULES.FARMERS,
    BI_MODULES.QUOTATIONS,
    BI_MODULES.ORDERS,
    BI_MODULES.SHIPMENTS,
    BI_MODULES.MARKETING,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  SALES_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.SALES,
    BI_MODULES.CUSTOMERS,
    BI_MODULES.PRODUCTS,
    BI_MODULES.QUOTATIONS,
    BI_MODULES.ORDERS,
    BI_MODULES.MARKETING,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  ACCOUNTS_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.FINANCIAL,
    BI_MODULES.ORDERS,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  FINANCE_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.FINANCIAL,
    BI_MODULES.ORDERS,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  PROCUREMENT_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.PROCUREMENT,
    BI_MODULES.FARMERS,
    BI_MODULES.PRODUCTS,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  ORDER_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.ORDERS,
    BI_MODULES.SHIPMENTS,
    BI_MODULES.PRODUCTS,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
  SHIPPING_ADMIN: [
    BI_MODULES.EXECUTIVE,
    BI_MODULES.SHIPMENTS,
    BI_MODULES.ORDERS,
    BI_MODULES.AI_INSIGHTS,
    BI_MODULES.REPORTS,
    BI_MODULES.ALERTS,
  ],
};

/**
 * Which report types each role can access/export.
 */
const REPORT_ACCESS_MAP = {
  sales: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN'],
  revenue: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  financial: ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  customer: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN'],
  product: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN', 'PROCUREMENT_ADMIN', 'ORDER_ADMIN'],
  procurement: ['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  farmer: ['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT_ADMIN'],
  quotation: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN'],
  order: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN', 'ORDER_ADMIN', 'SHIPPING_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  payment: ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  invoice: ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN', 'SALES_ADMIN', 'ORDER_ADMIN'],
  shipment: ['SUPER_ADMIN', 'ADMIN', 'SHIPPING_ADMIN', 'ORDER_ADMIN'],
  export: ['SUPER_ADMIN', 'ADMIN', 'SHIPPING_ADMIN', 'ORDER_ADMIN', 'SALES_ADMIN'],
  tax: ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'],
  growth: ['SUPER_ADMIN', 'ADMIN', 'SALES_ADMIN'],
};

const getAllowedModules = (role) => {
  if (!role || !INTERNAL_BI_ROLES.includes(role)) return [];
  return ROLE_MODULE_ACCESS[role] || [];
};

const getAllowedReports = (role) => {
  if (!role || !INTERNAL_BI_ROLES.includes(role)) return [];
  return Object.entries(REPORT_ACCESS_MAP)
    .filter(([, roles]) => roles.includes(role))
    .map(([key]) => key);
};

const hasModuleAccess = (role, moduleKey) => getAllowedModules(role).includes(moduleKey);

const hasReportAccess = (role, reportType) => {
  const allowed = REPORT_ACCESS_MAP[reportType];
  return Boolean(allowed && allowed.includes(role));
};

const canViewFinancials = (role) => ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'].includes(role);

const canViewFullPII = (role) => ['SUPER_ADMIN', 'ACCOUNTS_ADMIN', 'FINANCE_ADMIN'].includes(role);

const maskEmail = (email) => {
  if (!email || typeof email !== 'string') return '—';
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
};

const maskPhone = (phone) => {
  if (!phone || typeof phone !== 'string') return '—';
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(2, clean.length - 4))}${clean.slice(-4)}`;
};

const requireBIAccess = (req, res, next) => {
  const role = req.user?.role;
  if (!role || !INTERNAL_BI_ROLES.includes(role)) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'BI_FORBIDDEN',
        message: 'Access denied. Internal Business Intelligence is restricted to authorized management and team roles.',
      },
    });
  }
  next();
};

const requireBIModule = (moduleKey) => (req, res, next) => {
  const role = req.user?.role;
  if (!role || !hasModuleAccess(role, moduleKey)) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'BI_MODULE_FORBIDDEN',
        message: `Your role (${role || 'UNKNOWN'}) does not have permission to access the "${moduleKey}" BI module.`,
      },
    });
  }
  next();
};

module.exports = {
  BI_MODULES,
  INTERNAL_BI_ROLES,
  ROLE_MODULE_ACCESS,
  REPORT_ACCESS_MAP,
  getAllowedModules,
  getAllowedReports,
  hasModuleAccess,
  hasReportAccess,
  canViewFinancials,
  canViewFullPII,
  maskEmail,
  maskPhone,
  requireBIAccess,
  requireBIModule,
};
