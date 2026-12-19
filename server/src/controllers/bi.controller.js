/**
 * Master Business Intelligence (BI) Controller
 * Enforces RBAC, caching, audit logging, input validation, and secure exports.
 */

const prisma = require('../prisma');
const errorResponse = require('../utils/errorResponse');
const { parseBIFilters } = require('../utils/biFilters');
const cache = require('../utils/biCache');
const {
  getAllowedModules,
  getAllowedReports,
  hasReportAccess,
  canViewFinancials,
  ROLE_MODULE_ACCESS,
  REPORT_ACCESS_MAP,
} = require('../utils/biPermissions');
const analytics = require('../services/biAnalytics.service');
const { REPORT_CATALOG, generateReport } = require('../services/biReport.service');
const { generateCSVBuffer, generateXLSXBuffer, streamReportPDF } = require('../services/biExport.service');
const { getAiInsightsDashboard, answerQuestion } = require('../services/biAiAnalyst.service');
const {
  getAlertConfigurations,
  upsertAlertConfiguration,
  evaluateAlerts,
  dispatchAlertsToNotifications,
} = require('../services/biAlerts.service');

// Non-blocking audit logging for sensitive BI reads, exports & settings
const auditBI = (req, action, resourceType, resourceId = null, metadata = null) => {
  prisma.auditLog
    .create({
      data: {
        actorId: req.user?.id || null,
        action,
        resourceType,
        resourceId,
        newValue: metadata || undefined,
        ipAddress: req.ip || null,
        userAgent: (req.headers?.['user-agent'] || '').slice(0, 250) || null,
      },
    })
    .catch((err) => console.warn('[BI Audit] Failed to write log:', err.message));
};

const runCached = async (namespace, req, loader) => {
  const filters = parseBIFilters(req.query);
  const key = cache.buildCacheKey(namespace, req.user?.role, filters);
  if (!filters.noCache) {
    const hit = cache.get(key);
    if (hit) return { data: hit, cached: true, filters };
  }
  const data = await loader(filters);
  cache.set(key, data);
  return { data, cached: false, filters };
};

const getPermissions = (req, res) => {
  const role = req.user?.role;
  res.json({
    success: true,
    data: {
      role,
      modules: getAllowedModules(role),
      reports: getAllowedReports(role),
      canViewFinancials: canViewFinancials(role),
      externalAnalyticsConfigured: false,
      externalLlmConfigured: Boolean(process.env.GEMINI_API_KEY),
    },
  });
};

const getFilters = async (req, res) => {
  try {
    const { data, cached } = await runCached('filters', req, () => analytics.getFilterOptions());
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load BI filter options', err);
  }
};

const getExecutive = async (req, res) => {
  try {
    const { data, cached } = await runCached('executive', req, (f) => analytics.getExecutiveOverview(f, req.user));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Executive BI dashboard', err);
  }
};

const getSales = async (req, res) => {
  try {
    const { data, cached } = await runCached('sales', req, (f) => analytics.getSalesAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Sales analytics', err);
  }
};

const getFinancial = async (req, res) => {
  try {
    auditBI(req, 'BI_VIEW_FINANCIAL', 'BI_FINANCIAL', null, { query: req.query });
    const { data, cached } = await runCached('financial', req, (f) => analytics.getFinancialAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Financial analytics', err);
  }
};

const getProcurement = async (req, res) => {
  try {
    const { data, cached } = await runCached('procurement', req, (f) => analytics.getProcurementAnalytics(f, req.user));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Procurement & Farmer analytics', err);
  }
};

const getProducts = async (req, res) => {
  try {
    const { data, cached } = await runCached('products', req, (f) => analytics.getProductAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Product analytics', err);
  }
};

const getCustomers = async (req, res) => {
  try {
    const { data, cached } = await runCached('customers', req, (f) => analytics.getCustomerAnalytics(f, req.user));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Customer analytics', err);
  }
};

const getQuotations = async (req, res) => {
  try {
    const { data, cached } = await runCached('quotations', req, (f) => analytics.getQuotationAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Quotation analytics', err);
  }
};

const getOrders = async (req, res) => {
  try {
    const { data, cached } = await runCached('orders', req, (f) => analytics.getOrderAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Order analytics', err);
  }
};

const getShipments = async (req, res) => {
  try {
    const { data, cached } = await runCached('shipments', req, (f) => analytics.getShipmentExportAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Export & Shipment analytics', err);
  }
};

const getMarketing = async (req, res) => {
  try {
    const { data, cached } = await runCached('marketing', req, (f) => analytics.getMarketingAnalytics(f));
    res.json({ success: true, cached, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to load Marketing & Growth analytics', err);
  }
};

// ── Reports & Exports ────────────────────────────────────────────────────────

const listReports = (req, res) => {
  const allowedKeys = getAllowedReports(req.user?.role);
  const catalog = REPORT_CATALOG.filter((r) => allowedKeys.includes(r.key));
  res.json({ success: true, data: catalog });
};

const getReportData = async (req, res) => {
  try {
    const { type } = req.params;
    if (!hasReportAccess(req.user?.role, type)) {
      return res.status(403).json({
        success: false,
        error: { code: 'BI_REPORT_FORBIDDEN', message: `Your role cannot access the "${type}" report.` },
      });
    }
    const filters = parseBIFilters(req.query);
    const report = await generateReport(type, filters, req.user);
    auditBI(req, 'BI_VIEW_REPORT', 'BI_REPORT', type, { period: report.period, total: report.total });
    res.json({ success: true, data: report });
  } catch (err) {
    return errorResponse(res, err.status || 500, err.message || 'Failed to generate report', err);
  }
};

const exportReport = async (req, res) => {
  try {
    const { type } = req.params;
    const format = (req.query.format || 'csv').toLowerCase();
    if (!['csv', 'xlsx', 'excel', 'pdf'].includes(format)) {
      return res.status(400).json({ success: false, message: 'Invalid format. Use csv, xlsx, or pdf.' });
    }
    if (!hasReportAccess(req.user?.role, type)) {
      return res.status(403).json({
        success: false,
        error: { code: 'BI_EXPORT_FORBIDDEN', message: `Your role cannot export the "${type}" report.` },
      });
    }

    const filters = parseBIFilters(req.query);
    const report = await generateReport(type, filters, req.user, { exportAll: true });
    const safeName = `TAMILARASU_BI_${type}_${new Date().toISOString().slice(0, 10)}`;

    auditBI(req, `BI_EXPORT_${format.toUpperCase()}`, 'BI_REPORT', type, {
      period: report.period,
      rowCount: report.total,
      format,
    });

    // Optional record in BIReportHistory if migration is applied
    try {
      if (prisma.bIReportHistory) {
        await prisma.bIReportHistory.create({
          data: {
            reportType: type,
            format: format.toUpperCase(),
            periodLabel: report.period,
            rowCount: report.total,
            generatedById: req.user.id,
            filtersJson: { datePreset: filters.dateRange.preset, category: filters.category, country: filters.country },
          },
        });
      }
    } catch {
      // Optional table before migration — do not block export
    }

    if (format === 'csv') {
      const buf = generateCSVBuffer(report);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.csv"`);
      return res.send(buf);
    }

    if (format === 'xlsx' || format === 'excel') {
      const buf = generateXLSXBuffer(report);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.xlsx"`);
      return res.send(buf);
    }

    // PDF stream
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    await streamReportPDF(report, res, req.user?.name || req.user?.email);
  } catch (err) {
    if (!res.headersSent) {
      return errorResponse(res, err.status || 500, err.message || 'Failed to export report', err);
    }
  }
};

// ── AI Business Analyst ──────────────────────────────────────────────────────

const getAiInsights = async (req, res) => {
  try {
    const filters = parseBIFilters(req.query);
    auditBI(req, 'BI_AI_INSIGHTS_VIEW', 'BI_AI', null, { period: filters.dateRange.label });
    const data = await getAiInsightsDashboard(filters, req.user);
    res.json({ success: true, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to generate AI business insights', err);
  }
};

const askAiAnalyst = async (req, res) => {
  try {
    const { question } = req.body || {};
    const filters = parseBIFilters({ ...(req.query || {}), ...(req.body?.filters || {}) });
    auditBI(req, 'BI_AI_QUERY', 'BI_AI', null, { question: String(question || '').slice(0, 120) });
    const data = await answerQuestion(question, filters, req.user);
    res.json({ success: true, data });
  } catch (err) {
    return errorResponse(res, err.status || 500, err.message || 'Failed to answer BI question', err);
  }
};

// ── Business Alerts ──────────────────────────────────────────────────────────

const getAlerts = async (req, res) => {
  try {
    const data = await evaluateAlerts();
    res.json({ success: true, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to evaluate business alerts', err);
  }
};

const updateAlertRule = async (req, res) => {
  try {
    const data = await upsertAlertConfiguration(req.body || {}, req.user.id);
    auditBI(req, 'BI_ALERT_CONFIG_UPDATE', 'BI_ALERT', req.body?.alertKey, req.body);
    res.json({ success: true, data });
  } catch (err) {
    return errorResponse(res, err.status || 500, err.message || 'Failed to update alert rule', err);
  }
};

const triggerAlertNotifications = async (req, res) => {
  try {
    const data = await dispatchAlertsToNotifications();
    auditBI(req, 'BI_ALERT_DISPATCH', 'BI_ALERT', null, data);
    res.json({ success: true, message: `Dispatched ${data.sent} notification(s).`, data });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to dispatch alert notifications', err);
  }
};

// ── BI Settings & Audit History ──────────────────────────────────────────────

const getSettings = async (req, res) => {
  try {
    let reportHistory = [];
    let migrationRequired = false;
    try {
      if (prisma.bIReportHistory) {
        reportHistory = await prisma.bIReportHistory.findMany({ orderBy: { createdAt: 'desc' }, take: 25 });
      } else {
        migrationRequired = true;
      }
    } catch {
      migrationRequired = true;
    }

    const recentAudits = await prisma.auditLog.findMany({
      where: { action: { startsWith: 'BI_' } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    res.json({
      success: true,
      data: {
        roleMatrix: ROLE_MODULE_ACCESS,
        reportAccessMap: REPORT_ACCESS_MAP,
        cacheStats: cache.stats(),
        migrationRequired,
        reportHistory,
        recentAudits,
        integrations: {
          geminiAi: Boolean(process.env.GEMINI_API_KEY),
          googleAnalytics: Boolean(process.env.GA4_PROPERTY_ID),
          emailAlerts: Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USERNAME),
        },
      },
    });
  } catch (err) {
    return errorResponse(res, 500, 'Failed to fetch BI settings', err);
  }
};

const clearCache = (req, res) => {
  const cleared = cache.clear();
  auditBI(req, 'BI_CACHE_CLEAR', 'BI_SETTINGS', null, { cleared });
  res.json({ success: true, message: `Cleared ${cleared} cached BI snapshot(s).`, data: { cleared } });
};

module.exports = {
  getPermissions,
  getFilters,
  getExecutive,
  getSales,
  getFinancial,
  getProcurement,
  getProducts,
  getCustomers,
  getQuotations,
  getOrders,
  getShipments,
  getMarketing,
  listReports,
  getReportData,
  exportReport,
  getAiInsights,
  askAiAnalyst,
  getAlerts,
  updateAlertRule,
  triggerAlertNotifications,
  getSettings,
  clearCache,
};
