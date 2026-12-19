const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { authenticateUser } = require('../middleware/auth.middleware');
const { requireBIAccess, requireBIModule, BI_MODULES } = require('../utils/biPermissions');
const bi = require('../controllers/bi.controller');

// Dedicated rate limiters for analytics & expensive exports/AI
const biReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many BI requests. Please try again shortly.' },
});

const biHeavyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Export/AI rate limit reached. Please try again in a few minutes.' },
});

// All BI routes require authentication AND an authorized internal management/team role.
// FARMER and CUSTOMER receive 403 Forbidden on every route.
router.use(authenticateUser, requireBIAccess, biReadLimiter);

// Permissions & Global Filters
router.get('/permissions', bi.getPermissions);
router.get('/filters', bi.getFilters);

// Core Intelligence Modules
router.get('/executive', requireBIModule(BI_MODULES.EXECUTIVE), bi.getExecutive);
router.get('/sales', requireBIModule(BI_MODULES.SALES), bi.getSales);
router.get('/financial', requireBIModule(BI_MODULES.FINANCIAL), bi.getFinancial);
router.get('/procurement', requireBIModule(BI_MODULES.PROCUREMENT), bi.getProcurement);
router.get('/farmers', requireBIModule(BI_MODULES.FARMERS), bi.getProcurement);
router.get('/products', requireBIModule(BI_MODULES.PRODUCTS), bi.getProducts);
router.get('/customers', requireBIModule(BI_MODULES.CUSTOMERS), bi.getCustomers);
router.get('/quotations', requireBIModule(BI_MODULES.QUOTATIONS), bi.getQuotations);
router.get('/orders', requireBIModule(BI_MODULES.ORDERS), bi.getOrders);
router.get('/shipments', requireBIModule(BI_MODULES.SHIPMENTS), bi.getShipments);
router.get('/marketing', requireBIModule(BI_MODULES.MARKETING), bi.getMarketing);

// AI Business Analyst
router.get('/ai-insights', requireBIModule(BI_MODULES.AI_INSIGHTS), biHeavyLimiter, bi.getAiInsights);
router.post('/ai-insights/ask', requireBIModule(BI_MODULES.AI_INSIGHTS), biHeavyLimiter, bi.askAiAnalyst);

// 15 Reports & Secure Exports (CSV, XLSX, PDF)
router.get('/reports', requireBIModule(BI_MODULES.REPORTS), bi.listReports);
router.get('/reports/:type', requireBIModule(BI_MODULES.REPORTS), bi.getReportData);
router.get('/reports/:type/export', requireBIModule(BI_MODULES.REPORTS), biHeavyLimiter, bi.exportReport);

// Business Alerts & Automation
router.get('/alerts', requireBIModule(BI_MODULES.ALERTS), bi.getAlerts);
router.put('/alerts/rules', requireBIModule(BI_MODULES.SETTINGS), bi.updateAlertRule);
router.post('/alerts/dispatch', requireBIModule(BI_MODULES.SETTINGS), bi.triggerAlertNotifications);

// BI Settings, Audit & Cache Controls (SUPER_ADMIN only)
router.get('/settings', requireBIModule(BI_MODULES.SETTINGS), bi.getSettings);
router.post('/cache/clear', requireBIModule(BI_MODULES.SETTINGS), bi.clearCache);

module.exports = router;
