/**
 * Configurable Business Alerts & Automation Service.
 * Evaluates live rules against actual database records and integrates
 * with the existing Notification table & Socket.IO infrastructure.
 * Gracefully handles optional BIAlertConfiguration table before migration.
 */

const prisma = require('../prisma');
const { createNotification } = require('../controllers/notification.controller');

const DEFAULT_RULES = [
  { key: 'REVENUE_DROP', name: 'Revenue Drop (>20% vs prior 30 days)', category: 'FINANCIAL', severity: 'HIGH', threshold: 20, enabled: true },
  { key: 'SALES_GROWTH', name: 'Strong Sales Growth (>25% vs prior 30 days)', category: 'SALES', severity: 'INFO', threshold: 25, enabled: true },
  { key: 'ORDER_CANCELLATION', name: 'Unusual Order Cancellation Rate (>15%)', category: 'OPERATIONS', severity: 'HIGH', threshold: 15, enabled: true },
  { key: 'OUTSTANDING_PAYMENTS', name: 'High Outstanding Payments (>₹1,00,000)', category: 'FINANCIAL', severity: 'HIGH', threshold: 100000, enabled: true },
  { key: 'DELAYED_SHIPMENTS', name: 'Delayed Shipments (past ETA)', category: 'LOGISTICS', severity: 'CRITICAL', threshold: 1, enabled: true },
  { key: 'LOW_INVENTORY', name: 'Low Stock Products (<= 10 units)', category: 'INVENTORY', severity: 'MEDIUM', threshold: 10, enabled: true },
  { key: 'PENDING_QUOTATIONS', name: 'Stale Pending Quotations (>3 days old)', category: 'SALES', severity: 'MEDIUM', threshold: 3, enabled: true },
  { key: 'PROCUREMENT_DELAYS', name: 'Overdue Farmer Purchase Orders', category: 'PROCUREMENT', severity: 'HIGH', threshold: 1, enabled: true },
  { key: 'PAYMENT_FAILURES', name: 'Failed Payment Transactions', category: 'FINANCIAL', severity: 'CRITICAL', threshold: 1, enabled: true },
  { key: 'PRODUCT_DEMAND_SURGE', name: 'Product Demand Surge (Pending RFQs)', category: 'SALES', severity: 'INFO', threshold: 3, enabled: true },
];

const isMissingTableError = (err) => err?.code === 'P2021' || (err?.message || '').includes('does not exist');

const getAlertConfigurations = async () => {
  try {
    const model = prisma.bIAlertConfiguration;
    if (!model) return { migrationRequired: true, rules: DEFAULT_RULES };
    const rows = await model.findMany({ orderBy: { createdAt: 'asc' } });
    if (rows.length === 0) {
      return { migrationRequired: false, rules: DEFAULT_RULES };
    }
    const merged = DEFAULT_RULES.map((def) => {
      const saved = rows.find((r) => r.alertKey === def.key);
      return saved
        ? { ...def, id: saved.id, threshold: saved.threshold, enabled: saved.isEnabled, severity: saved.severity }
        : def;
    });
    return { migrationRequired: false, rules: merged };
  } catch (err) {
    if (isMissingTableError(err)) return { migrationRequired: true, rules: DEFAULT_RULES };
    throw err;
  }
};

const upsertAlertConfiguration = async (payload, userId) => {
  const { alertKey, threshold, isEnabled, severity } = payload;
  const def = DEFAULT_RULES.find((r) => r.key === alertKey);
  if (!def) {
    const err = new Error(`Unknown alert rule key: ${alertKey}`);
    err.status = 400;
    throw err;
  }

  try {
    const saved = await prisma.bIAlertConfiguration.upsert({
      where: { alertKey },
      update: {
        threshold: Number.isFinite(Number(threshold)) ? Number(threshold) : def.threshold,
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : def.enabled,
        severity: ['INFO', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) ? severity : def.severity,
        updatedById: userId,
      },
      create: {
        alertKey,
        name: def.name,
        category: def.category,
        severity: ['INFO', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) ? severity : def.severity,
        threshold: Number.isFinite(Number(threshold)) ? Number(threshold) : def.threshold,
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : def.enabled,
        updatedById: userId,
      },
    });
    return { migrationRequired: false, rule: saved };
  } catch (err) {
    if (isMissingTableError(err)) {
      return { migrationRequired: true, message: 'Apply Prisma migration 2_add_bi_tables to persist custom alert thresholds.' };
    }
    throw err;
  }
};

const evaluateAlerts = async () => {
  const { rules, migrationRequired } = await getAlertConfigurations();
  const ruleMap = Object.fromEntries(rules.map((r) => [r.key, r]));

  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const d60 = new Date(now.getTime() - 60 * 86400000);
  const staleQuoteDate = new Date(now.getTime() - (ruleMap.PENDING_QUOTATIONS?.threshold || 3) * 86400000);

  const [
    curSales,
    prevSales,
    totalOrders30,
    cancelledOrders30,
    outstandingInv,
    delayedShipments,
    lowStockProducts,
    staleQuotes,
    overduePOs,
    failedPayments,
    demandSurgeItems,
  ] = await Promise.all([
    prisma.order.aggregate({ where: { createdAt: { gte: d30 }, status: { not: 'CANCELLED' } }, _sum: { totalAmount: true } }),
    prisma.order.aggregate({ where: { createdAt: { gte: d60, lt: d30 }, status: { not: 'CANCELLED' } }, _sum: { totalAmount: true } }),
    prisma.order.count({ where: { createdAt: { gte: d30 } } }),
    prisma.order.count({ where: { createdAt: { gte: d30 }, status: 'CANCELLED' } }),
    prisma.invoice.aggregate({ where: { status: { not: 'CANCELLED' }, paymentStatus: { not: 'PAID' } }, _sum: { balanceDue: true } }),
    prisma.shipment.count({ where: { status: { notIn: ['DELIVERED', 'CANCELLED'] }, eta: { lt: now } } }),
    prisma.product.findMany({ where: { isActive: true, stock: { lte: ruleMap.LOW_INVENTORY?.threshold || 10 } }, select: { id: true, name: true, stock: true }, take: 10 }),
    prisma.quotation.count({ where: { status: { in: ['DRAFT', 'SENT', 'VIEWED'] }, createdAt: { lt: staleQuoteDate } } }),
    prisma.purchaseOrder.count({ where: { procurementStatus: { notIn: ['COMPLETED', 'REJECTED_AFTER_QUALITY_CHECK'] }, expectedDate: { lt: now } } }),
    prisma.payment.count({ where: { paymentStatus: 'FAILED', createdAt: { gte: d30 } } }),
    prisma.quotationItem.groupBy({ by: ['productId'], _count: { id: true }, having: { id: { _count: { gte: ruleMap.PRODUCT_DEMAND_SURGE?.threshold || 3 } } } }),
  ]);

  const alerts = [];
  const cs = curSales._sum.totalAmount || 0;
  const ps = prevSales._sum.totalAmount || 0;

  if (ruleMap.REVENUE_DROP?.enabled && ps > 0) {
    const dropPct = ((ps - cs) / ps) * 100;
    if (dropPct >= ruleMap.REVENUE_DROP.threshold) {
      alerts.push({
        key: 'REVENUE_DROP',
        severity: ruleMap.REVENUE_DROP.severity,
        category: 'FINANCIAL',
        title: `Sales dropped ${dropPct.toFixed(1)}% over last 30 days`,
        detail: `Current 30-day sales: ₹${cs.toLocaleString('en-IN')} vs previous 30-day sales: ₹${ps.toLocaleString('en-IN')}.`,
        metricValue: Number(dropPct.toFixed(1)),
        link: '/business-intelligence/sales',
      });
    }
  }

  if (ruleMap.SALES_GROWTH?.enabled && ps > 0) {
    const growthPct = ((cs - ps) / ps) * 100;
    if (growthPct >= ruleMap.SALES_GROWTH.threshold) {
      alerts.push({
        key: 'SALES_GROWTH',
        severity: 'INFO',
        category: 'SALES',
        title: `Sales grew ${growthPct.toFixed(1)}% over last 30 days`,
        detail: `Current 30-day sales reached ₹${cs.toLocaleString('en-IN')} (prior: ₹${ps.toLocaleString('en-IN')}).`,
        metricValue: Number(growthPct.toFixed(1)),
        link: '/business-intelligence/sales',
      });
    }
  }

  if (ruleMap.ORDER_CANCELLATION?.enabled && totalOrders30 > 0) {
    const cancelPct = (cancelledOrders30 / totalOrders30) * 100;
    if (cancelPct >= ruleMap.ORDER_CANCELLATION.threshold) {
      alerts.push({
        key: 'ORDER_CANCELLATION',
        severity: ruleMap.ORDER_CANCELLATION.severity,
        category: 'OPERATIONS',
        title: `High cancellation rate: ${cancelPct.toFixed(1)}%`,
        detail: `${cancelledOrders30} of ${totalOrders30} orders in the last 30 days were cancelled.`,
        metricValue: Number(cancelPct.toFixed(1)),
        link: '/business-intelligence/orders',
      });
    }
  }

  const outstanding = outstandingInv._sum.balanceDue || 0;
  if (ruleMap.OUTSTANDING_PAYMENTS?.enabled && outstanding >= ruleMap.OUTSTANDING_PAYMENTS.threshold) {
    alerts.push({
      key: 'OUTSTANDING_PAYMENTS',
      severity: ruleMap.OUTSTANDING_PAYMENTS.severity,
      category: 'FINANCIAL',
      title: `Outstanding invoices total ₹${outstanding.toLocaleString('en-IN')}`,
      detail: `Exceeds configured alert threshold of ₹${ruleMap.OUTSTANDING_PAYMENTS.threshold.toLocaleString('en-IN')}.`,
      metricValue: outstanding,
      link: '/business-intelligence/financial',
    });
  }

  if (ruleMap.DELAYED_SHIPMENTS?.enabled && delayedShipments >= ruleMap.DELAYED_SHIPMENTS.threshold) {
    alerts.push({
      key: 'DELAYED_SHIPMENTS',
      severity: ruleMap.DELAYED_SHIPMENTS.severity,
      category: 'LOGISTICS',
      title: `${delayedShipments} shipment(s) past ETA`,
      detail: 'Active shipments have exceeded their estimated arrival date without delivery confirmation.',
      metricValue: delayedShipments,
      link: '/business-intelligence/shipments',
    });
  }

  if (ruleMap.LOW_INVENTORY?.enabled && lowStockProducts.length > 0) {
    alerts.push({
      key: 'LOW_INVENTORY',
      severity: ruleMap.LOW_INVENTORY.severity,
      category: 'INVENTORY',
      title: `${lowStockProducts.length} active product(s) running low on stock`,
      detail: lowStockProducts.map((p) => `${p.name} (${p.stock})`).join(', '),
      metricValue: lowStockProducts.length,
      link: '/business-intelligence/products',
    });
  }

  if (ruleMap.PENDING_QUOTATIONS?.enabled && staleQuotes > 0) {
    alerts.push({
      key: 'PENDING_QUOTATIONS',
      severity: ruleMap.PENDING_QUOTATIONS.severity,
      category: 'SALES',
      title: `${staleQuotes} quotation(s) pending > ${ruleMap.PENDING_QUOTATIONS.threshold} days`,
      detail: 'Follow up with customers or pricing admins to prevent expiry.',
      metricValue: staleQuotes,
      link: '/business-intelligence/quotations',
    });
  }

  if (ruleMap.PROCUREMENT_DELAYS?.enabled && overduePOs >= ruleMap.PROCUREMENT_DELAYS.threshold) {
    alerts.push({
      key: 'PROCUREMENT_DELAYS',
      severity: ruleMap.PROCUREMENT_DELAYS.severity,
      category: 'PROCUREMENT',
      title: `${overduePOs} farmer purchase order(s) overdue`,
      detail: 'Expected delivery date has passed with procurement still open.',
      metricValue: overduePOs,
      link: '/business-intelligence/procurement',
    });
  }

  if (ruleMap.PAYMENT_FAILURES?.enabled && failedPayments >= ruleMap.PAYMENT_FAILURES.threshold) {
    alerts.push({
      key: 'PAYMENT_FAILURES',
      severity: ruleMap.PAYMENT_FAILURES.severity,
      category: 'FINANCIAL',
      title: `${failedPayments} failed payment(s) in last 30 days`,
      detail: 'Review payment gateway / manual settlement records.',
      metricValue: failedPayments,
      link: '/business-intelligence/financial',
    });
  }

  if (ruleMap.PRODUCT_DEMAND_SURGE?.enabled && demandSurgeItems.length > 0) {
    alerts.push({
      key: 'PRODUCT_DEMAND_SURGE',
      severity: 'INFO',
      category: 'SALES',
      title: `${demandSurgeItems.length} product(s) showing elevated RFQ demand`,
      detail: `Products appearing in ${ruleMap.PRODUCT_DEMAND_SURGE.threshold}+ quotation requests.`,
      metricValue: demandSurgeItems.length,
      link: '/business-intelligence/products',
    });
  }

  return {
    evaluatedAt: now.toISOString(),
    migrationRequired,
    totalTriggered: alerts.length,
    alerts,
    rules,
  };
};

const dispatchAlertsToNotifications = async () => {
  const result = await evaluateAlerts();
  const criticalOrHigh = result.alerts.filter((a) => ['CRITICAL', 'HIGH'].includes(a.severity));
  if (criticalOrHigh.length === 0) return { sent: 0, alertsChecked: result.alerts.length };

  const admins = await prisma.user.findMany({
    where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
    select: { id: true },
  });

  let sent = 0;
  for (const alert of criticalOrHigh) {
    for (const admin of admins) {
      await createNotification(admin.id, `[BI Alert] ${alert.title}`, alert.detail, 'SYSTEM', `/admin${alert.link}`);
      sent += 1;
    }
  }
  return { sent, alertsTriggered: criticalOrHigh.length };
};

module.exports = {
  DEFAULT_RULES,
  getAlertConfigurations,
  upsertAlertConfiguration,
  evaluateAlerts,
  dispatchAlertsToNotifications,
};
