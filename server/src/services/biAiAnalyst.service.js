/**
 * AI-Powered Business Analyst Service
 * - ZERO unrestricted SQL execution. Uses ONLY controlled, RBAC-scoped BI service APIs.
 * - ZERO exposure of database credentials, secrets, or unauthorized PII.
 * - Clearly distinguishes HISTORICAL_FACT, FORECAST, and RECOMMENDATION.
 * - Reports dataPeriod and methodology on every insight.
 * - Uses deterministic statistical analytics (growth delta, z-score anomaly detection,
 *   OLS linear-regression forecasting) and optionally enhances narrative phrasing if
 *   GEMINI_API_KEY is configured in server/.env.
 */

const axios = require('axios');
const analytics = require('./biAnalytics.service');
const { evaluateAlerts } = require('./biAlerts.service');
const { hasModuleAccess, BI_MODULES, canViewFinancials } = require('../utils/biPermissions');

const formatINR = (n) => {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return 'N/A';
  return `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

// Simple ordinary least squares linear forecast over sequential periods
const linearForecast = (values, stepsAhead = 3) => {
  const n = values.length;
  if (n < 2) return null;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const predictions = [];
  for (let s = 1; s <= stepsAhead; s++) {
    predictions.push(Math.max(0, Number((intercept + slope * (n - 1 + s)).toFixed(2))));
  }
  const meanY = sumY / n;
  const ssTot = values.reduce((acc, y) => acc + (y - meanY) ** 2, 0);
  const ssRes = values.reduce((acc, y, i) => acc + (y - (intercept + slope * i)) ** 2, 0);
  const r2 = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;

  return { slope: Number(slope.toFixed(2)), r2: Number(r2.toFixed(2)), predictions };
};

// Gather ONLY the BI slices authorized for the requesting user
const gatherAuthorizedContext = async (filters, user) => {
  const role = user?.role;
  const ctx = {
    role,
    period: filters.dateRange.label,
    financialsAllowed: canViewFinancials(role),
  };

  const tasks = [];
  tasks.push(analytics.getExecutiveOverview(filters, user).then((d) => { ctx.executive = d; }));
  if (hasModuleAccess(role, BI_MODULES.SALES)) {
    tasks.push(analytics.getSalesAnalytics(filters).then((d) => { ctx.sales = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.FINANCIAL)) {
    tasks.push(analytics.getFinancialAnalytics(filters).then((d) => { ctx.financial = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.CUSTOMERS)) {
    tasks.push(analytics.getCustomerAnalytics(filters, user).then((d) => { ctx.customers = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.PRODUCTS)) {
    tasks.push(analytics.getProductAnalytics(filters).then((d) => { ctx.products = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.PROCUREMENT) || hasModuleAccess(role, BI_MODULES.FARMERS)) {
    tasks.push(analytics.getProcurementAnalytics(filters, user).then((d) => { ctx.procurement = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.QUOTATIONS)) {
    tasks.push(analytics.getQuotationAnalytics(filters).then((d) => { ctx.quotations = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.ORDERS)) {
    tasks.push(analytics.getOrderAnalytics(filters).then((d) => { ctx.orders = d; }));
  }
  if (hasModuleAccess(role, BI_MODULES.SHIPMENTS)) {
    tasks.push(analytics.getShipmentExportAnalytics(filters).then((d) => { ctx.shipments = d; }));
  }
  tasks.push(evaluateAlerts().then((d) => { ctx.alerts = d; }).catch(() => { ctx.alerts = { alerts: [] }; }));

  await Promise.all(tasks);
  return ctx;
};

const getAiInsightsDashboard = async (filters, user) => {
  const ctx = await gatherAuthorizedContext(filters, user);
  const kpis = ctx.executive?.kpis || {};
  const insights = [];
  const anomalies = [];
  const risks = [];
  const opportunities = [];
  const recommendations = [];

  // Executive Summary (HISTORICAL_FACT)
  const summaryParts = [
    `During ${ctx.period}, TAMILARASU ENTERPRISES recorded ${kpis.totalOrders?.value ?? 0} total orders with ${formatINR(kpis.totalSales?.value)} in non-cancelled sales and ${formatINR(kpis.totalRevenue?.value)} in actual collected payments.`,
  ];
  if (ctx.financial) {
    summaryParts.push(`Outstanding invoice balance stands at ${formatINR(ctx.financial.kpis.outstandingInvoiceValue.value)} (collection rate: ${ctx.financial.kpis.collectionRate.value}%).`);
  }
  if (ctx.quotations) {
    summaryParts.push(`Quotation conversion rate is ${ctx.quotations.kpis.conversionRate.value}% across ${ctx.quotations.kpis.totalQuotations.value} quotations.`);
  }
  if (ctx.orders) {
    summaryParts.push(`Order fulfilment rate is ${ctx.orders.kpis.fulfilmentRate.value}% with ${ctx.orders.kpis.delayedOrders.value} delayed open order(s).`);
  }

  // Sales Anomaly Detection
  if (ctx.sales?.timeSeries?.length >= 3) {
    const vals = ctx.sales.timeSeries.map((t) => t.sales);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    const last = ctx.sales.timeSeries[ctx.sales.timeSeries.length - 1];
    if (std > 0 && Math.abs(last.sales - mean) / std >= 1.5) {
      anomalies.push({
        classification: 'HISTORICAL_FACT',
        title: last.sales > mean ? `Positive sales spike in ${last.period}` : `Sales dip detected in ${last.period}`,
        detail: `${last.period} sales (${formatINR(last.sales)}) deviated significantly from the period mean (${formatINR(mean)}).`,
        methodology: 'Z-score threshold >= 1.5 standard deviations across time-series buckets.',
        dataPeriod: ctx.period,
      });
    }
  }

  // Forecasting (OLS Linear Regression)
  const forecasts = [];
  if (ctx.sales?.timeSeries?.length >= 2) {
    const fc = linearForecast(ctx.sales.timeSeries.map((t) => t.sales), 3);
    if (fc) {
      forecasts.push({
        classification: 'FORECAST',
        metric: 'Sales Value Projection',
        trend: fc.slope > 0 ? 'Growing' : fc.slope < 0 ? 'Declining' : 'Stable',
        nextPeriods: fc.predictions,
        confidenceR2: fc.r2,
        methodology: 'Ordinary Least Squares (OLS) linear trend over actual historical sales buckets. Not a guarantee of future revenue.',
        dataPeriod: ctx.period,
      });
    }
  }
  if (ctx.products?.demandTrend?.length >= 2) {
    const fc = linearForecast(ctx.products.demandTrend.map((t) => t.units), 3);
    if (fc) {
      forecasts.push({
        classification: 'FORECAST',
        metric: 'Unit Demand Projection',
        trend: fc.slope > 0 ? 'Increasing Demand' : fc.slope < 0 ? 'Softening Demand' : 'Flat Demand',
        nextPeriods: fc.predictions,
        confidenceR2: fc.r2,
        methodology: 'OLS linear regression over historical ordered units per bucket.',
        dataPeriod: ctx.period,
      });
    }
  }

  // Top insights
  if (ctx.sales?.byProduct?.[0]?.sales > 0) {
    insights.push({
      classification: 'HISTORICAL_FACT',
      category: 'Sales',
      title: `Top Revenue Product: ${ctx.sales.byProduct[0].name}`,
      detail: `Generated ${formatINR(ctx.sales.byProduct[0].sales)} from ${ctx.sales.byProduct[0].unitsSold} units sold.`,
      dataPeriod: ctx.period,
      methodology: 'Sum of non-cancelled OrderItem.subtotal grouped by Product.',
    });
  }
  if (ctx.customers?.segments) {
    const hv = ctx.customers.segments.find((s) => s.segment === 'High-Value Customers')?.count || 0;
    const inactive = ctx.customers.segments.find((s) => s.segment === 'Inactive Customers')?.count || 0;
    insights.push({
      classification: 'HISTORICAL_FACT',
      category: 'Customers',
      title: `${hv} High-Value | ${inactive} Inactive Customers`,
      detail: `Retention rate among buying customers is ${ctx.customers.kpis.retentionRate.value}%.`,
      dataPeriod: ctx.period,
      methodology: 'Top-quartile cumulative spend = High-Value; no order >90 days = Inactive.',
    });
    if (inactive > 0) {
      opportunities.push({
        classification: 'RECOMMENDATION',
        title: `Re-engage ${inactive} inactive customer(s)`,
        detail: 'Target customers with no order in 90+ days with refreshed quotes or seasonal product availability.',
        priority: 'MEDIUM',
      });
    }
  }
  if (ctx.procurement?.topPerformers?.[0]) {
    const topF = ctx.procurement.topPerformers[0];
    insights.push({
      classification: 'HISTORICAL_FACT',
      category: 'Procurement',
      title: `Top Farmer Supplier: ${topF.name} (${topF.farmName})`,
      detail: `${formatINR(topF.procurementValue)} procured with ${topF.reliabilityScore}/100 reliability score.`,
      dataPeriod: ctx.period,
      methodology: 'Weighted score: 40% product approval rate + 40% PO completion rate + 20% verified status.',
    });
  }

  // Risks & Recommendations from real alerts
  for (const a of (ctx.alerts?.alerts || [])) {
    if (['CRITICAL', 'HIGH'].includes(a.severity)) {
      risks.push({
        classification: 'HISTORICAL_FACT',
        severity: a.severity,
        title: a.title,
        detail: a.detail,
        dataPeriod: 'Current live state',
      });
    }
  }

  if (ctx.financial && ctx.financial.kpis.outstandingInvoiceValue.value > 0) {
    recommendations.push({
      classification: 'RECOMMENDATION',
      priority: 'HIGH',
      title: 'Prioritize receivables follow-up',
      detail: `Recover ${formatINR(ctx.financial.kpis.outstandingInvoiceValue.value)} across unpaid invoices, focusing on 61–90+ day aging buckets.`,
    });
  }
  if (ctx.orders && ctx.orders.kpis.delayedOrders.value > 0) {
    recommendations.push({
      classification: 'RECOMMENDATION',
      priority: 'HIGH',
      title: `Resolve ${ctx.orders.kpis.delayedOrders.value} delayed open order(s)`,
      detail: 'Inspect order lifecycle bottlenecks in Processing and Ready to Ship stages.',
    });
  }
  if (ctx.quotations && ctx.quotations.kpis.pendingQuotations.value > 0) {
    recommendations.push({
      classification: 'RECOMMENDATION',
      priority: 'MEDIUM',
      title: `Convert ${ctx.quotations.kpis.pendingQuotations.value} pending quotation(s)`,
      detail: 'Speeding up pricing responses improves quote-to-order conversion rate.',
    });
  }
  if (ctx.products && ctx.products.lowStockItems.length > 0) {
    recommendations.push({
      classification: 'RECOMMENDATION',
      priority: 'MEDIUM',
      title: `Replenish ${ctx.products.lowStockItems.length} low-stock SKU(s)`,
      detail: `Coordinate farmer procurement for: ${ctx.products.lowStockItems.slice(0, 4).map((p) => p.name).join(', ')}.`,
    });
  }

  // Note on external LLM
  const externalLlmConfigured = Boolean(process.env.GEMINI_API_KEY);

  return {
    meta: {
      dataPeriod: ctx.period,
      generatedAt: new Date().toISOString(),
      authorizedRole: user?.role,
      engine: externalLlmConfigured ? 'Deterministic BI Engine + Gemini Narrative' : 'Deterministic Statistical BI Engine',
      externalLlmConfigured,
      securityNote: 'AI Analyst uses ONLY controlled, RBAC-scoped analytics APIs. No SQL execution, credentials, or unauthorized records are accessible.',
    },
    executiveSummary: {
      classification: 'HISTORICAL_FACT',
      text: summaryParts.join(' '),
      dataPeriod: ctx.period,
      methodology: 'Aggregated directly from live Prisma analytics services scoped to user permissions.',
    },
    insights,
    anomalies,
    forecasts,
    risks,
    opportunities,
    recommendations,
    suggestedQuestions: [
      'How is my business performing this month?',
      'Which products generate the highest revenue?',
      'Which customers contribute the most revenue?',
      'Why are sales decreasing?',
      'Which products have increasing demand?',
      'Which farmers have the best procurement performance?',
      'What is the current outstanding payment amount?',
      'Which quotations have the highest conversion rate?',
      'Which orders are delayed?',
      'What business improvements should management prioritize?',
    ],
  };
};

// Optional Gemini narrative polish — receives ONLY non-sensitive aggregated text
const tryGeminiPolish = async (question, structuredAnswer) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  try {
    const resp = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are an enterprise BI analyst for TAMILARASU ENTERPRISES. Rewrite the following verified analytical answer concisely in executive English. Do NOT invent any numbers, facts, or dates.\n\nQuestion: ${question}\nVerified Data: ${structuredAnswer}`,
              },
            ],
          },
        ],
      },
      { timeout: 8000 }
    );
    return resp.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
};

const answerQuestion = async (rawQuestion, filters, user) => {
  const question = String(rawQuestion || '').trim().slice(0, 500);
  if (!question) {
    const err = new Error('Please enter a business question.');
    err.status = 400;
    throw err;
  }

  const q = question.toLowerCase();
  const ctx = await gatherAuthorizedContext(filters, user);
  const kpis = ctx.executive?.kpis || {};
  let answer = '';
  let classification = 'HISTORICAL_FACT';
  let methodology = '';
  let supportingData = null;

  if (q.includes('outstanding') || q.includes('unpaid') || q.includes('receivable') || q.includes('payment')) {
    if (!ctx.financial) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Financial / Outstanding Payment data.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const fk = ctx.financial.kpis;
    answer = `Outstanding invoice balance for ${ctx.period} is ${formatINR(fk.outstandingInvoiceValue.value)} (Total Invoiced: ${formatINR(fk.totalInvoiced.value)}). Actual collected payments recorded in Payment table: ${formatINR(fk.paymentsReceived.value)} (Pending: ${formatINR(fk.pendingPayments.value)}, Failed: ${formatINR(fk.failedPayments.value)}).`;
    methodology = 'Payments are calculated strictly from Payment records; outstanding balances sum unpaid Invoice.balanceDue.';
    supportingData = ctx.financial.receivablesAging;
  } else if (q.includes('farmer') || q.includes('supplier') || q.includes('procurement')) {
    if (!ctx.procurement) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Procurement & Farmer analytics.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const top = ctx.procurement.topPerformers.slice(0, 5);
    answer = top.length > 0
      ? `Top-performing farmer suppliers (${ctx.period}): ${top.map((f, i) => `${i + 1}. ${f.name} (${formatINR(f.procurementValue)}, reliability ${f.reliabilityScore}/100)`).join('; ')}. Total procurement value: ${formatINR(ctx.procurement.kpis.totalProcurementValue.value)}.`
      : `No completed farmer purchase orders exist yet for ${ctx.period}. Total registered farmers: ${ctx.procurement.kpis.totalRegisteredFarmers.value}.`;
    methodology = 'Ranked by PurchaseOrder procurement value and weighted reliability score.';
    supportingData = top.map((f) => ({ name: f.name, farm: f.farmName, value: f.procurementValue, score: f.reliabilityScore }));
  } else if (q.includes('delayed') || q.includes('late') || q.includes('bottleneck')) {
    if (!ctx.orders) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Order operational analytics.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const delayed = ctx.orders.delayedOrders.slice(0, 5);
    answer = delayed.length > 0
      ? `There are ${ctx.orders.kpis.delayedOrders.value} delayed open order(s). Most urgent: ${delayed.map((o) => `${o.orderNumber} (${o.status}, ${o.ageDays}d old)`).join('; ')}.`
      : `Great news — zero delayed open orders were detected for ${ctx.period}.`;
    methodology = 'Open orders past preferredDeliveryDate or older than 7 days.';
    supportingData = delayed;
  } else if (q.includes('quotation') || q.includes('quote') || q.includes('rfq') || q.includes('conversion')) {
    if (!ctx.quotations) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Quotation analytics.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const topCust = ctx.quotations.byCustomer.slice(0, 3);
    answer = `Overall quotation conversion rate is ${ctx.quotations.kpis.conversionRate.value}% (${ctx.quotations.kpis.acceptedQuotations.value} accepted out of ${ctx.quotations.kpis.totalQuotations.value} total, ${ctx.quotations.kpis.convertedQuotations.value} converted to orders). ${topCust.length ? `Top customers by quote volume: ${topCust.map((c) => `${c.name} (${c.conversionRate}% conv.)`).join(', ')}.` : ''}`;
    methodology = 'Accepted quotations divided by total quotations in the selected period.';
    supportingData = ctx.quotations.funnel;
  } else if (q.includes('customer') || q.includes('client') || q.includes('buyer')) {
    if (!ctx.customers) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Customer analytics.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const top = ctx.customers.topCustomers.slice(0, 5);
    answer = top.length > 0
      ? `Top revenue-contributing customers: ${top.map((c, i) => `${i + 1}. ${c.name} (${formatINR(c.totalSpend)}, ${c.orderCount} orders)`).join('; ')}. Overall retention rate: ${ctx.customers.kpis.retentionRate.value}%.`
      : `No customer order spend recorded for ${ctx.period}. Total registered customers: ${ctx.customers.kpis.totalCustomers.value}.`;
    methodology = 'Cumulative non-cancelled Order.totalAmount per customer.';
    supportingData = top.map((c) => ({ name: c.name, spend: c.totalSpend, orders: c.orderCount, segment: c.segment }));
  } else if (q.includes('demand') || q.includes('growing') || q.includes('trending')) {
    if (!ctx.products) {
      return {
        question,
        classification: 'HISTORICAL_FACT',
        answer: 'Access restricted: Your role does not have permission to view Product analytics.',
        dataPeriod: ctx.period,
        methodology: 'Server-side RBAC enforcement.',
      };
    }
    const highDemand = [...ctx.products.products].sort((a, b) => b.demandScore - a.demandScore).slice(0, 5);
    classification = 'HISTORICAL_FACT';
    answer = highDemand.length > 0
      ? `Highest-demand products (combining ordered units and RFQ frequency): ${highDemand.map((p, i) => `${i + 1}. ${p.name} (${p.unitsSold} sold, ${p.quotationCount} RFQs)`).join('; ')}.`
      : 'No product demand activity found in the selected period.';
    methodology = 'Composite demand score = (unitsSold × 2) + (quotationCount × 5).';
    supportingData = highDemand.map((p) => ({ name: p.name, unitsSold: p.unitsSold, rfqs: p.quotationCount, demandScore: p.demandScore }));
  } else if (q.includes('product') || q.includes('highest revenue') || q.includes('best sell')) {
    const top = ctx.sales?.byProduct?.slice(0, 5) || ctx.executive?.charts?.topProducts?.slice(0, 5) || [];
    answer = top.length > 0
      ? `Highest revenue products (${ctx.period}): ${top.map((p, i) => `${i + 1}. ${p.name} (${formatINR(p.sales ?? p.revenue)})`).join('; ')}.`
      : `No product revenue recorded during ${ctx.period}.`;
    methodology = 'Sum of non-cancelled OrderItem.subtotal per product.';
    supportingData = top;
  } else if (q.includes('decreas') || q.includes('drop') || q.includes('decline') || q.includes('why')) {
    const salesChange = kpis.totalSales?.changePercent;
    const cancelCount = ctx.orders?.kpis?.cancelledOrders?.value ?? ctx.sales?.kpis?.cancelledOrders?.value ?? 0;
    const lostQuotes = ctx.quotations?.lostQuotations?.length ?? 0;
    answer = `Sales change vs previous period: ${salesChange !== null && salesChange !== undefined ? `${salesChange}%` : 'No prior period baseline available'}. Contributing operational signals: ${cancelCount} cancelled order(s), ${lostQuotes} rejected/expired/cancelled quotation(s), and ${ctx.orders?.kpis?.delayedOrders?.value ?? 0} delayed open order(s). ${ctx.sales?.lowPerformingProducts?.length ? `Slowest catalog items include ${ctx.sales.lowPerformingProducts.slice(0, 3).map((p) => p.name).join(', ')}.` : ''}`;
    methodology = 'Cross-references period-over-period sales delta with cancellations, lost quotes, and low-performing SKUs.';
    supportingData = { salesChangePercent: salesChange, cancelledOrders: cancelCount, lostQuotations: lostQuotes };
  } else if (q.includes('priorit') || q.includes('improve') || q.includes('recommend') || q.includes('should')) {
    const dash = await getAiInsightsDashboard(filters, user);
    classification = 'RECOMMENDATION';
    const recs = dash.recommendations;
    answer = recs.length > 0
      ? `Top management priorities: ${recs.map((r, i) => `${i + 1}. [${r.priority}] ${r.title} — ${r.detail}`).join(' ')}`
      : 'Operations look healthy based on current data. Maintain proactive follow-ups on quotations and farmer verification.';
    methodology = 'Prioritized rule engine combining overdue receivables, delayed orders, stale quotes, and low stock alerts.';
    supportingData = recs;
  } else {
    // Default: "How is my business performing?"
    const dash = await getAiInsightsDashboard(filters, user);
    answer = dash.executiveSummary.text;
    methodology = dash.executiveSummary.methodology;
    supportingData = {
      orders: kpis.totalOrders?.value,
      sales: kpis.totalSales?.value,
      collectedRevenue: kpis.totalRevenue?.value,
      quotationConversion: kpis.quotationConversionRate?.value,
    };
  }

  const polished = await tryGeminiPolish(question, answer);

  return {
    question,
    classification,
    answer: polished || answer,
    enhancedByLlm: Boolean(polished),
    dataPeriod: ctx.period,
    methodology,
    supportingData,
    generatedAt: new Date().toISOString(),
  };
};

module.exports = { getAiInsightsDashboard, answerQuestion };
