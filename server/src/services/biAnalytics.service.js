/**
 * Centralized Business Intelligence & Analytics Service
 * Queries ONLY existing production Prisma models with targeted projections.
 * Never fabricates financial figures, expenses, profit, inventory, or traffic.
 */

const prisma = require('../prisma');
const { dateWhere, buildKpiMetric, bucketKeyForDate } = require('../utils/biFilters');
const { canViewFinancials, canViewFullPII, maskEmail, maskPhone } = require('../utils/biPermissions');

const REVENUE_ORDER_EXCLUDED = ['CANCELLED'];
const PAID_STATUSES = ['PAID', 'COMPLETED', 'SUCCESS'];
const PENDING_ORDER_STATUSES = ['PENDING', 'QUOTED'];
const ACTIVE_SHIPMENT_EXCLUDED = ['DELIVERED', 'CANCELLED'];

// ── Shared Order/Invoice/Procurement Filter Builders ─────────────────────────

const buildOrderWhere = (filters, start, end) => {
  const where = { ...dateWhere('createdAt', start, end) };
  if (filters.orderStatus) where.status = filters.orderStatus;
  if (filters.customerId) where.userId = filters.customerId;
  if (filters.country) where.country = { equals: filters.country, mode: 'insensitive' };
  if (filters.location) {
    where.OR = [
      { shippingAddress: { contains: filters.location, mode: 'insensitive' } },
      { user: { city: { contains: filters.location, mode: 'insensitive' } } },
      { user: { state: { contains: filters.location, mode: 'insensitive' } } },
    ];
  }
  if (filters.productId || filters.category) {
    where.orderItems = {
      some: {
        ...(filters.productId ? { productId: filters.productId } : {}),
        ...(filters.category ? { product: { category: filters.category } } : {}),
      },
    };
  }
  if (filters.paymentStatus) {
    where.payment = { paymentStatus: filters.paymentStatus };
  }
  if (filters.shipmentStatus) {
    where.shipments = { some: { status: filters.shipmentStatus } };
  }
  if (filters.currency) {
    where.invoices = { some: { currency: filters.currency } };
  }
  return where;
};

const buildInvoiceWhere = (filters, start, end) => {
  const where = { ...dateWhere('invoiceDate', start, end) };
  if (filters.customerId) where.userId = filters.customerId;
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.currency) where.currency = filters.currency;
  if (filters.country) where.countryOfDestination = { equals: filters.country, mode: 'insensitive' };
  return where;
};

const buildPaymentWhere = (filters, start, end) => {
  const where = { ...dateWhere('createdAt', start, end) };
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.customerId) where.order = { ...(where.order || {}), userId: filters.customerId };
  if (filters.country) where.order = { ...(where.order || {}), country: { equals: filters.country, mode: 'insensitive' } };
  return where;
};

const buildPurchaseOrderWhere = (filters, start, end) => {
  const where = { ...dateWhere('createdAt', start, end) };
  if (filters.farmerId) where.farmerId = filters.farmerId;
  if (filters.category) where.farmerProduct = { ...(where.farmerProduct || {}), category: filters.category };
  if (filters.location) {
    where.farmerProduct = {
      ...(where.farmerProduct || {}),
      OR: [
        { district: { contains: filters.location, mode: 'insensitive' } },
        { state: { contains: filters.location, mode: 'insensitive' } },
      ],
    };
  }
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  return where;
};

const round2 = (n) => Number((Number(n) || 0).toFixed(2));
const safePct = (num, den) => (den > 0 ? round2((num / den) * 100) : 0);

const daysBetween = (a, b) => {
  if (!a || !b) return null;
  const diff = (new Date(b).getTime() - new Date(a).getTime()) / 86400000;
  return diff >= 0 ? diff : null;
};

// ── Filter Dropdown Options ──────────────────────────────────────────────────

const getFilterOptions = async () => {
  const [products, customers, farmers, orderCountries, invCurrencies, farmerLocations] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, name: true, category: true, isActive: true },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      select: { id: true, name: true, companyName: true, country: true, city: true, state: true },
      orderBy: { name: 'asc' },
      take: 300,
    }),
    prisma.user.findMany({
      where: { role: 'FARMER' },
      select: { id: true, name: true, farmerProfile: { select: { farmName: true, district: true, state: true } } },
      orderBy: { name: 'asc' },
      take: 300,
    }),
    prisma.order.findMany({
      where: { country: { not: null } },
      distinct: ['country'],
      select: { country: true },
    }),
    prisma.invoice.findMany({
      distinct: ['currency'],
      select: { currency: true },
    }),
    prisma.farmerProfile.findMany({
      select: { district: true, state: true },
      distinct: ['district', 'state'],
    }),
  ]);

  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))].sort();
  const countries = [...new Set([
    ...orderCountries.map((o) => o.country),
    ...customers.map((c) => c.country),
  ].filter(Boolean))].sort();
  const currencies = [...new Set(['INR', ...invCurrencies.map((i) => i.currency).filter(Boolean)])].sort();
  const locations = [...new Set([
    ...customers.map((c) => c.city),
    ...customers.map((c) => c.state),
    ...farmerLocations.map((f) => f.district),
    ...farmerLocations.map((f) => f.state),
  ].filter(Boolean))].sort();

  return {
    products: products.map((p) => ({ id: p.id, name: p.name, category: p.category, isActive: p.isActive })),
    categories,
    customers: customers.map((c) => ({ id: c.id, name: c.companyName ? `${c.name} (${c.companyName})` : c.name })),
    farmers: farmers.map((f) => ({ id: f.id, name: f.farmerProfile?.farmName ? `${f.name} (${f.farmerProfile.farmName})` : f.name })),
    countries,
    currencies,
    locations,
    orderStatuses: ['PENDING', 'QUOTED', 'CONFIRMED', 'PROCESSING', 'READY_TO_SHIP', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
    paymentStatuses: ['PENDING', 'UNPAID', 'PARTIAL', 'PAID', 'FAILED', 'REFUNDED'],
    shipmentStatuses: ['READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'ARRIVED', 'DELIVERED'],
  };
};

// ── 3. Executive Overview ────────────────────────────────────────────────────

const getExecutiveOverview = async (filters, user) => {
  const { start, end, prevStart, prevEnd, label, prevLabel } = filters.dateRange;
  const includeFinancial = canViewFinancials(user?.role);

  const curOrderWhere = buildOrderWhere(filters, start, end);
  const prevOrderWhere = prevStart ? buildOrderWhere(filters, prevStart, prevEnd) : null;

  const curNonCancelled = { ...curOrderWhere, status: filters.orderStatus || { notIn: REVENUE_ORDER_EXCLUDED } };
  const prevNonCancelled = prevOrderWhere ? { ...prevOrderWhere, status: filters.orderStatus || { notIn: REVENUE_ORDER_EXCLUDED } } : null;

  const curInvWhere = { ...buildInvoiceWhere(filters, start, end), status: { not: 'CANCELLED' } };
  const prevInvWhere = prevStart ? { ...buildInvoiceWhere(filters, prevStart, prevEnd), status: { not: 'CANCELLED' } } : null;

  const curPayWhere = { ...buildPaymentWhere(filters, start, end), paymentStatus: { in: PAID_STATUSES } };
  const prevPayWhere = prevStart ? { ...buildPaymentWhere(filters, prevStart, prevEnd), paymentStatus: { in: PAID_STATUSES } } : null;

  const curQuoteWhere = { ...dateWhere('createdAt', start, end), ...(filters.customerId ? { userId: filters.customerId } : {}) };
  const prevQuoteWhere = prevStart ? { ...dateWhere('createdAt', prevStart, prevEnd), ...(filters.customerId ? { userId: filters.customerId } : {}) } : null;

  const curPoWhere = { ...buildPurchaseOrderWhere(filters, start, end), procurementStatus: { not: 'REJECTED_AFTER_QUALITY_CHECK' } };
  const prevPoWhere = prevStart ? { ...buildPurchaseOrderWhere(filters, prevStart, prevEnd), procurementStatus: { not: 'REJECTED_AFTER_QUALITY_CHECK' } } : null;

  const [
    curOrdersAgg,
    curOrderCount,
    prevOrdersAgg,
    prevOrderCount,
    curPaymentsAgg,
    prevPaymentsAgg,
    curInvoices,
    prevInvoices,
    totalCustomers,
    prevCustomers,
    activeCustomersCur,
    activeCustomersPrev,
    totalProducts,
    curQuoteTotal,
    curQuoteAccepted,
    prevQuoteTotal,
    prevQuoteAccepted,
    curPoAgg,
    prevPoAgg,
    totalFarmers,
    prevFarmers,
    pendingOrders,
    prevPendingOrders,
    activeShipments,
    recentTrendOrders,
    orderStatusGroups,
    quotationGroups,
    topOrderItems,
  ] = await Promise.all([
    prisma.order.aggregate({ where: curNonCancelled, _sum: { totalAmount: true } }),
    prisma.order.count({ where: curOrderWhere }),
    prevNonCancelled ? prisma.order.aggregate({ where: prevNonCancelled, _sum: { totalAmount: true } }) : Promise.resolve({ _sum: { totalAmount: null } }),
    prevOrderWhere ? prisma.order.count({ where: prevOrderWhere }) : Promise.resolve(null),
    prisma.payment.aggregate({ where: curPayWhere, _sum: { amount: true } }),
    prevPayWhere ? prisma.payment.aggregate({ where: prevPayWhere, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: null } }),
    includeFinancial
      ? prisma.invoice.aggregate({ where: { ...curInvWhere, paymentStatus: { not: 'PAID' } }, _sum: { balanceDue: true } })
      : Promise.resolve({ _sum: { balanceDue: null } }),
    includeFinancial && prevInvWhere
      ? prisma.invoice.aggregate({ where: { ...prevInvWhere, paymentStatus: { not: 'PAID' } }, _sum: { balanceDue: true } })
      : Promise.resolve({ _sum: { balanceDue: null } }),
    prisma.user.count({ where: { role: 'CUSTOMER', ...dateWhere('createdAt', start, end) } }),
    prevStart ? prisma.user.count({ where: { role: 'CUSTOMER', ...dateWhere('createdAt', prevStart, prevEnd) } }) : Promise.resolve(null),
    prisma.order.findMany({ where: curOrderWhere, distinct: ['userId'], select: { userId: true } }),
    prevOrderWhere ? prisma.order.findMany({ where: prevOrderWhere, distinct: ['userId'], select: { userId: true } }) : Promise.resolve(null),
    prisma.product.count({ where: { isActive: true, ...(filters.category ? { category: filters.category } : {}) } }),
    prisma.quotation.count({ where: curQuoteWhere }),
    prisma.quotation.count({ where: { ...curQuoteWhere, status: 'ACCEPTED' } }),
    prevQuoteWhere ? prisma.quotation.count({ where: prevQuoteWhere }) : Promise.resolve(null),
    prevQuoteWhere ? prisma.quotation.count({ where: { ...prevQuoteWhere, status: 'ACCEPTED' } }) : Promise.resolve(null),
    prisma.purchaseOrder.aggregate({ where: curPoWhere, _sum: { totalAmount: true } }),
    prevPoWhere ? prisma.purchaseOrder.aggregate({ where: prevPoWhere, _sum: { totalAmount: true } }) : Promise.resolve({ _sum: { totalAmount: null } }),
    prisma.user.count({ where: { role: 'FARMER', ...dateWhere('createdAt', start, end) } }),
    prevStart ? prisma.user.count({ where: { role: 'FARMER', ...dateWhere('createdAt', prevStart, prevEnd) } }) : Promise.resolve(null),
    prisma.order.count({ where: { ...curOrderWhere, status: { in: PENDING_ORDER_STATUSES } } }),
    prevOrderWhere ? prisma.order.count({ where: { ...prevOrderWhere, status: { in: PENDING_ORDER_STATUSES } } }) : Promise.resolve(null),
    prisma.shipment.count({ where: { status: { notIn: ACTIVE_SHIPMENT_EXCLUDED }, ...dateWhere('createdAt', start, end) } }),
    prisma.order.findMany({
      where: curNonCancelled,
      select: { createdAt: true, totalAmount: true, status: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.order.groupBy({ by: ['status'], where: curOrderWhere, _count: { id: true } }),
    prisma.quotation.groupBy({ by: ['status'], where: curQuoteWhere, _count: { id: true } }),
    prisma.orderItem.findMany({
      where: { order: curNonCancelled },
      select: { quantity: true, subtotal: true, product: { select: { id: true, name: true, category: true } } },
    }),
  ]);

  const totalSales = curOrdersAgg._sum.totalAmount || 0;
  const prevSales = prevOrdersAgg?._sum?.totalAmount;
  const actualPaymentsReceived = curPaymentsAgg._sum.amount || 0;
  const prevPaymentsReceived = prevPaymentsAgg?._sum?.amount;

  const curConvRate = safePct(curQuoteAccepted, curQuoteTotal);
  const prevConvRate = prevQuoteTotal !== null ? safePct(prevQuoteAccepted || 0, prevQuoteTotal) : null;

  // Build revenue trend series
  const trendMap = new Map();
  for (const ord of recentTrendOrders) {
    const key = bucketKeyForDate(ord.createdAt, filters.granularity);
    const curr = trendMap.get(key) || { period: key, sales: 0, orders: 0 };
    curr.sales += ord.totalAmount || 0;
    curr.orders += 1;
    trendMap.set(key, curr);
  }
  const revenueTrend = [...trendMap.values()].map((r) => ({ ...r, sales: round2(r.sales) }));

  // Top products
  const prodMap = new Map();
  for (const item of topOrderItems) {
    if (!item.product) continue;
    const prev = prodMap.get(item.product.id) || {
      id: item.product.id,
      name: item.product.name,
      category: item.product.category,
      revenue: 0,
      units: 0,
    };
    prev.revenue += item.subtotal || 0;
    prev.units += item.quantity || 0;
    prodMap.set(item.product.id, prev);
  }
  const topProducts = [...prodMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)
    .map((p) => ({ ...p, revenue: round2(p.revenue) }));

  const comparePeriod = prevStart ? prevLabel : 'No prior period (All Time)';

  return {
    meta: {
      period: label,
      previousPeriod: comparePeriod,
      generatedAt: new Date().toISOString(),
      financialsAuthorized: includeFinancial,
      methodology: {
        totalRevenue: 'Sum of actual recorded payments with PAID/COMPLETED/SUCCESS status (not invoices).',
        totalSales: 'Sum of non-cancelled Order.totalAmount values within the selected period.',
        outstandingPayments: 'Sum of Invoice.balanceDue where status != CANCELLED and paymentStatus != PAID.',
        totalExpenses: 'Unavailable — no operational expense ledger model exists in the database.',
        netProfit: 'Unavailable — requires complete unit cost and operational expense records.',
      },
    },
    kpis: {
      totalRevenue: buildKpiMetric(actualPaymentsReceived, prevPaymentsReceived, label, {
        unit: 'currency',
        note: 'Actual collected payments (Payment records)',
      }),
      totalSales: buildKpiMetric(totalSales, prevSales, label, {
        unit: 'currency',
        note: 'Non-cancelled order value',
      }),
      totalOrders: buildKpiMetric(curOrderCount, prevOrderCount, label, { decimals: 0 }),
      totalCustomers: buildKpiMetric(totalCustomers, prevCustomers, label, { decimals: 0 }),
      activeCustomers: buildKpiMetric(activeCustomersCur.length, activeCustomersPrev ? activeCustomersPrev.length : null, label, { decimals: 0 }),
      totalProducts: buildKpiMetric(totalProducts, null, 'Current Catalog', { decimals: 0, note: 'Active catalog products' }),
      totalQuotations: buildKpiMetric(curQuoteTotal, prevQuoteTotal, label, { decimals: 0 }),
      quotationConversionRate: buildKpiMetric(curConvRate, prevConvRate, label, { unit: 'percent', decimals: 1 }),
      totalProcurementValue: buildKpiMetric(curPoAgg._sum.totalAmount || 0, prevPoAgg?._sum?.totalAmount, label, { unit: 'currency' }),
      totalFarmerSuppliers: buildKpiMetric(totalFarmers, prevFarmers, label, { decimals: 0 }),
      totalExpenses: buildKpiMetric(null, null, label, {
        dataAvailable: false,
        unit: 'currency',
        note: 'Expense ledger not maintained in current database',
      }),
      netProfit: buildKpiMetric(null, null, label, {
        dataAvailable: false,
        unit: 'currency',
        note: 'Incomplete cost & expense records — profit omitted for accuracy',
      }),
      outstandingPayments: includeFinancial
        ? buildKpiMetric(curInvoices._sum.balanceDue || 0, prevInvoices?._sum?.balanceDue, label, { unit: 'currency' })
        : buildKpiMetric(null, null, label, {
            dataAvailable: false,
            unit: 'currency',
            note: 'Restricted — requires Finance/Accounts/Super Admin role',
          }),
      pendingOrders: buildKpiMetric(pendingOrders, prevPendingOrders, label, { decimals: 0 }),
      activeShipments: buildKpiMetric(activeShipments, null, label, { decimals: 0 }),
    },
    charts: {
      revenueTrend,
      orderStatusDistribution: orderStatusGroups.map((g) => ({ status: g.status, count: g._count.id })),
      quotationStatusDistribution: quotationGroups.map((g) => ({ status: g.status, count: g._count.id })),
      topProducts,
    },
  };
};

// ── 4. Sales Intelligence ────────────────────────────────────────────────────

const getSalesAnalytics = async (filters) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const where = buildOrderWhere(filters, start, end);
  const prevWhere = prevStart ? buildOrderWhere(filters, prevStart, prevEnd) : null;

  const [orders, prevOrders, allProducts, totalQuotations] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        country: true,
        internalNotes: true,
        createdAt: true,
        user: { select: { id: true, name: true, companyName: true, city: true, state: true, country: true } },
        orderItems: {
          select: {
            quantity: true,
            subtotal: true,
            product: { select: { id: true, name: true, category: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prevWhere
      ? prisma.order.findMany({ where: prevWhere, select: { status: true, totalAmount: true } })
      : Promise.resolve(null),
    prisma.product.findMany({
      where: filters.category ? { category: filters.category } : {},
      select: { id: true, name: true, category: true, price: true, isActive: true },
    }),
    prisma.quotation.count({ where: dateWhere('createdAt', start, end) }),
  ]);

  const validOrders = orders.filter((o) => !REVENUE_ORDER_EXCLUDED.includes(o.status));
  const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED');
  const prevValidOrders = prevOrders ? prevOrders.filter((o) => !REVENUE_ORDER_EXCLUDED.includes(o.status)) : null;

  const totalSales = validOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const prevTotalSales = prevValidOrders ? prevValidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0) : null;
  const aov = validOrders.length > 0 ? totalSales / validOrders.length : 0;
  const prevAov = prevValidOrders && prevValidOrders.length > 0 ? prevTotalSales / prevValidOrders.length : null;
  const convertedFromQuoteCount = validOrders.filter((o) => (o.internalNotes || '').includes('Generated from Quotation')).length;

  // Time series by granularity
  const seriesMap = new Map();
  const byProduct = new Map();
  const byCategory = new Map();
  const byCustomer = new Map();
  const byLocation = new Map();
  const byChannel = new Map([
    ['Direct Order', { channel: 'Direct Order', orders: 0, sales: 0 }],
    ['Converted Quotation', { channel: 'Converted Quotation', orders: 0, sales: 0 }],
  ]);

  for (const o of validOrders) {
    const key = bucketKeyForDate(o.createdAt, filters.granularity);
    const s = seriesMap.get(key) || { period: key, sales: 0, orders: 0, aov: 0 };
    s.sales += o.totalAmount || 0;
    s.orders += 1;
    seriesMap.set(key, s);

    const ch = (o.internalNotes || '').includes('Generated from Quotation') ? 'Converted Quotation' : 'Direct Order';
    const ce = byChannel.get(ch);
    ce.orders += 1;
    ce.sales += o.totalAmount || 0;

    if (o.user) {
      const cust = byCustomer.get(o.user.id) || {
        customerId: o.user.id,
        name: o.user.companyName ? `${o.user.name} (${o.user.companyName})` : o.user.name,
        orders: 0,
        sales: 0,
      };
      cust.orders += 1;
      cust.sales += o.totalAmount || 0;
      byCustomer.set(o.user.id, cust);
    }

    const loc = o.country || o.user?.country || o.user?.state || o.user?.city || 'Unspecified';
    const le = byLocation.get(loc) || { location: loc, orders: 0, sales: 0 };
    le.orders += 1;
    le.sales += o.totalAmount || 0;
    byLocation.set(loc, le);

    for (const item of o.orderItems || []) {
      if (!item.product) continue;
      if (filters.productId && item.product.id !== filters.productId) continue;
      if (filters.category && item.product.category !== filters.category) continue;

      const pe = byProduct.get(item.product.id) || {
        productId: item.product.id,
        name: item.product.name,
        category: item.product.category,
        unitsSold: 0,
        sales: 0,
      };
      pe.unitsSold += item.quantity || 0;
      pe.sales += item.subtotal || 0;
      byProduct.set(item.product.id, pe);

      const cat = byCategory.get(item.product.category || 'Uncategorized') || {
        category: item.product.category || 'Uncategorized',
        unitsSold: 0,
        sales: 0,
      };
      cat.unitsSold += item.quantity || 0;
      cat.sales += item.subtotal || 0;
      byCategory.set(item.product.category || 'Uncategorized', cat);
    }
  }

  const timeSeries = [...seriesMap.values()].map((s) => ({
    period: s.period,
    sales: round2(s.sales),
    orders: s.orders,
    aov: s.orders > 0 ? round2(s.sales / s.orders) : 0,
  }));

  // Include zero-sale active products for low-performing visibility
  for (const p of allProducts) {
    if (!byProduct.has(p.id)) {
      byProduct.set(p.id, { productId: p.id, name: p.name, category: p.category, unitsSold: 0, sales: 0 });
    }
  }

  const productList = [...byProduct.values()].map((p) => ({ ...p, sales: round2(p.sales) }));
  const topProducts = [...productList].sort((a, b) => b.sales - a.sales).slice(0, 10);
  const lowPerformingProducts = [...productList].sort((a, b) => a.sales - b.sales).slice(0, 10);

  return {
    meta: {
      period: label,
      granularity: filters.granularity,
      returnsSupported: false,
      returnsNote: 'No returns/refunds order status exists in the current order lifecycle schema.',
    },
    kpis: {
      totalSales: buildKpiMetric(totalSales, prevTotalSales, label, { unit: 'currency' }),
      totalOrders: buildKpiMetric(validOrders.length, prevValidOrders ? prevValidOrders.length : null, label, { decimals: 0 }),
      averageOrderValue: buildKpiMetric(aov, prevAov, label, { unit: 'currency' }),
      orderConversionRate: buildKpiMetric(
        totalQuotations > 0 ? safePct(convertedFromQuoteCount, totalQuotations) : safePct(validOrders.length, orders.length),
        null,
        label,
        { unit: 'percent', decimals: 1, note: totalQuotations > 0 ? 'Converted quotations / total quotations' : 'Non-cancelled / total orders' }
      ),
      cancelledOrders: buildKpiMetric(cancelledOrders.length, prevOrders ? prevOrders.filter((o) => o.status === 'CANCELLED').length : null, label, { decimals: 0 }),
      salesGrowthPercent: buildKpiMetric(
        prevTotalSales && prevTotalSales > 0 ? round2(((totalSales - prevTotalSales) / prevTotalSales) * 100) : null,
        null,
        label,
        { unit: 'percent', decimals: 1, dataAvailable: prevTotalSales !== null && prevTotalSales > 0 }
      ),
    },
    timeSeries,
    byProduct: topProducts,
    lowPerformingProducts,
    byCategory: [...byCategory.values()].sort((a, b) => b.sales - a.sales).map((c) => ({ ...c, sales: round2(c.sales) })),
    byCustomer: [...byCustomer.values()].sort((a, b) => b.sales - a.sales).slice(0, 15).map((c) => ({ ...c, sales: round2(c.sales) })),
    byLocation: [...byLocation.values()].sort((a, b) => b.sales - a.sales).map((l) => ({ ...l, sales: round2(l.sales) })),
    byChannel: [...byChannel.values()].map((c) => ({ ...c, sales: round2(c.sales) })),
    cancelledDetails: cancelledOrders.slice(0, 20).map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.user?.name || '—',
      amount: round2(o.totalAmount),
      date: o.createdAt,
    })),
  };
};

// ── 5. Financial Intelligence ────────────────────────────────────────────────

const getFinancialAnalytics = async (filters) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const invWhere = buildInvoiceWhere(filters, start, end);
  const prevInvWhere = prevStart ? buildInvoiceWhere(filters, prevStart, prevEnd) : null;
  const payWhere = buildPaymentWhere(filters, start, end);
  const prevPayWhere = prevStart ? buildPaymentWhere(filters, prevStart, prevEnd) : null;
  const poWhere = buildPurchaseOrderWhere(filters, start, end);

  const [invoices, prevInvoices, payments, prevPayments, purchaseOrders] = await Promise.all([
    prisma.invoice.findMany({
      where: invWhere,
      select: {
        id: true,
        invoiceNumber: true,
        invoiceDate: true,
        status: true,
        paymentStatus: true,
        currency: true,
        subtotal: true,
        discount: true,
        taxableAmount: true,
        cgstAmount: true,
        sgstAmount: true,
        igstAmount: true,
        totalTax: true,
        grandTotal: true,
        amountPaid: true,
        balanceDue: true,
        taxTreatment: true,
        user: { select: { id: true, name: true, companyName: true } },
      },
      orderBy: { invoiceDate: 'asc' },
    }),
    prevInvWhere
      ? prisma.invoice.findMany({
          where: prevInvWhere,
          select: { status: true, paymentStatus: true, grandTotal: true, balanceDue: true, totalTax: true },
        })
      : Promise.resolve(null),
    prisma.payment.findMany({
      where: payWhere,
      select: { id: true, amount: true, paymentStatus: true, paymentMethod: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prevPayWhere
      ? prisma.payment.findMany({ where: prevPayWhere, select: { amount: true, paymentStatus: true } })
      : Promise.resolve(null),
    prisma.purchaseOrder.findMany({
      where: poWhere,
      select: { totalAmount: true, procurementStatus: true, paymentStatus: true, createdAt: true },
    }),
  ]);

  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
  const prevActiveInvoices = prevInvoices ? prevInvoices.filter((i) => i.status !== 'CANCELLED') : null;

  const totalInvoiced = activeInvoices.reduce((s, i) => s + (i.grandTotal || 0), 0);
  const prevTotalInvoiced = prevActiveInvoices ? prevActiveInvoices.reduce((s, i) => s + (i.grandTotal || 0), 0) : null;
  const outstandingInvoiceValue = activeInvoices
    .filter((i) => i.paymentStatus !== 'PAID')
    .reduce((s, i) => s + (i.balanceDue || 0), 0);
  const prevOutstanding = prevActiveInvoices
    ? prevActiveInvoices.filter((i) => i.paymentStatus !== 'PAID').reduce((s, i) => s + (i.balanceDue || 0), 0)
    : null;

  // Payments strictly from Payment model (NOT invoice status!)
  const paymentsReceived = payments
    .filter((p) => PAID_STATUSES.includes(p.paymentStatus))
    .reduce((s, p) => s + (p.amount || 0), 0);
  const prevPaymentsReceived = prevPayments
    ? prevPayments.filter((p) => PAID_STATUSES.includes(p.paymentStatus)).reduce((s, p) => s + (p.amount || 0), 0)
    : null;
  const pendingPayments = payments
    .filter((p) => ['PENDING', 'UNPAID', 'PARTIAL', 'PROCESSING'].includes(p.paymentStatus))
    .reduce((s, p) => s + (p.amount || 0), 0);
  const failedPayments = payments
    .filter((p) => p.paymentStatus === 'FAILED')
    .reduce((s, p) => s + (p.amount || 0), 0);
  const refundedAmounts = payments
    .filter((p) => p.paymentStatus === 'REFUNDED')
    .reduce((s, p) => s + (p.amount || 0), 0);

  // Tax breakdown
  const cgstTotal = activeInvoices.reduce((s, i) => s + (i.cgstAmount || 0), 0);
  const sgstTotal = activeInvoices.reduce((s, i) => s + (i.sgstAmount || 0), 0);
  const igstTotal = activeInvoices.reduce((s, i) => s + (i.igstAmount || 0), 0);
  const totalTax = activeInvoices.reduce((s, i) => s + (i.totalTax || 0), 0);
  const prevTotalTax = prevActiveInvoices ? prevActiveInvoices.reduce((s, i) => s + (i.totalTax || 0), 0) : null;

  // Collection trends
  const collMap = new Map();
  for (const p of payments.filter((x) => PAID_STATUSES.includes(x.paymentStatus))) {
    const k = bucketKeyForDate(p.createdAt, filters.granularity);
    const e = collMap.get(k) || { period: k, collected: 0, invoiced: 0 };
    e.collected += p.amount || 0;
    collMap.set(k, e);
  }
  for (const inv of activeInvoices) {
    const k = bucketKeyForDate(inv.invoiceDate, filters.granularity);
    const e = collMap.get(k) || { period: k, collected: 0, invoiced: 0 };
    e.invoiced += inv.grandTotal || 0;
    collMap.set(k, e);
  }
  const collectionTrends = [...collMap.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((r) => ({ ...r, collected: round2(r.collected), invoiced: round2(r.invoiced) }));

  // Receivables aging
  const now = Date.now();
  const agingBuckets = {
    '0-30 Days': { bucket: '0-30 Days', count: 0, amount: 0 },
    '31-60 Days': { bucket: '31-60 Days', count: 0, amount: 0 },
    '61-90 Days': { bucket: '61-90 Days', count: 0, amount: 0 },
    '90+ Days': { bucket: '90+ Days', count: 0, amount: 0 },
  };
  for (const inv of activeInvoices.filter((i) => i.paymentStatus !== 'PAID' && (i.balanceDue || 0) > 0)) {
    const ageDays = Math.floor((now - new Date(inv.invoiceDate).getTime()) / 86400000);
    const key = ageDays <= 30 ? '0-30 Days' : ageDays <= 60 ? '31-60 Days' : ageDays <= 90 ? '61-90 Days' : '90+ Days';
    agingBuckets[key].count += 1;
    agingBuckets[key].amount += inv.balanceDue || 0;
  }

  // Invoice status breakdown
  const statusMap = new Map();
  const currencyMap = new Map();
  const treatmentMap = new Map();
  const custPayMap = new Map();
  for (const inv of invoices) {
    const se = statusMap.get(inv.status) || { status: inv.status, count: 0, amount: 0 };
    se.count += 1;
    se.amount += inv.grandTotal || 0;
    statusMap.set(inv.status, se);

    if (inv.status !== 'CANCELLED') {
      const cur = inv.currency || 'INR';
      const ce = currencyMap.get(cur) || { currency: cur, invoiced: 0, balanceDue: 0, count: 0 };
      ce.invoiced += inv.grandTotal || 0;
      ce.balanceDue += inv.balanceDue || 0;
      ce.count += 1;
      currencyMap.set(cur, ce);

      const tr = inv.taxTreatment || 'DOMESTIC';
      const te = treatmentMap.get(tr) || { treatment: tr, taxableAmount: 0, totalTax: 0, count: 0 };
      te.taxableAmount += inv.taxableAmount || 0;
      te.totalTax += inv.totalTax || 0;
      te.count += 1;
      treatmentMap.set(tr, te);

      if (inv.user) {
        const cp = custPayMap.get(inv.user.id) || {
          customerId: inv.user.id,
          name: inv.user.companyName ? `${inv.user.name} (${inv.user.companyName})` : inv.user.name,
          invoiced: 0,
          paid: 0,
          outstanding: 0,
          invoiceCount: 0,
        };
        cp.invoiced += inv.grandTotal || 0;
        cp.paid += inv.amountPaid || 0;
        cp.outstanding += inv.balanceDue || 0;
        cp.invoiceCount += 1;
        custPayMap.set(inv.user.id, cp);
      }
    }
  }

  // Procurement cost summary
  const validPos = purchaseOrders.filter((po) => po.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK');
  const totalProcurementCost = validPos.reduce((s, po) => s + (po.totalAmount || 0), 0);
  const paidProcurementCost = validPos.filter((po) => po.paymentStatus === 'PAID').reduce((s, po) => s + (po.totalAmount || 0), 0);

  return {
    meta: {
      period: label,
      importantNote: 'Payments received are strictly sourced from Payment records. Issued/Finalized invoices are NOT counted as proof of payment.',
      profitabilityNote: 'Net Profit, Operational Expenses, and Product/Order Gross Margins are intentionally omitted because complete COGS (unit cost per SKU) and operational expense ledger records do not exist in the current schema.',
    },
    kpis: {
      totalInvoiced: buildKpiMetric(totalInvoiced, prevTotalInvoiced, label, { unit: 'currency' }),
      paymentsReceived: buildKpiMetric(paymentsReceived, prevPaymentsReceived, label, { unit: 'currency' }),
      pendingPayments: buildKpiMetric(pendingPayments, null, label, { unit: 'currency' }),
      failedPayments: buildKpiMetric(failedPayments, null, label, { unit: 'currency' }),
      refundedAmounts: buildKpiMetric(refundedAmounts, null, label, { unit: 'currency' }),
      outstandingInvoiceValue: buildKpiMetric(outstandingInvoiceValue, prevOutstanding, label, { unit: 'currency' }),
      totalTax: buildKpiMetric(totalTax, prevTotalTax, label, { unit: 'currency' }),
      collectionRate: buildKpiMetric(safePct(paymentsReceived, totalInvoiced), null, label, { unit: 'percent', decimals: 1 }),
      totalProcurementCost: buildKpiMetric(totalProcurementCost, null, label, { unit: 'currency' }),
      netProfit: buildKpiMetric(null, null, label, {
        dataAvailable: false,
        unit: 'currency',
        note: 'Requires complete COGS & operational expense ledger',
      }),
    },
    taxBreakdown: {
      cgst: round2(cgstTotal),
      sgst: round2(sgstTotal),
      igst: round2(igstTotal),
      totalTax: round2(totalTax),
      byTreatment: [...treatmentMap.values()].map((t) => ({
        ...t,
        taxableAmount: round2(t.taxableAmount),
        totalTax: round2(t.totalTax),
      })),
    },
    collectionTrends,
    receivablesAging: Object.values(agingBuckets).map((b) => ({ ...b, amount: round2(b.amount) })),
    invoiceStatuses: [...statusMap.values()].map((s) => ({ ...s, amount: round2(s.amount) })),
    currencyBreakdown: [...currencyMap.values()].map((c) => ({
      ...c,
      invoiced: round2(c.invoiced),
      balanceDue: round2(c.balanceDue),
    })),
    customerPaymentBehavior: [...custPayMap.values()]
      .sort((a, b) => b.outstanding - a.outstanding)
      .slice(0, 15)
      .map((c) => ({
        ...c,
        invoiced: round2(c.invoiced),
        paid: round2(c.paid),
        outstanding: round2(c.outstanding),
        onTimeScore: c.invoiced > 0 ? round2((c.paid / c.invoiced) * 100) : 0,
      })),
    profitability: {
      dataAvailable: false,
      procurementCostRecorded: round2(totalProcurementCost),
      procurementCostPaid: round2(paidProcurementCost),
      operationalExpenses: null,
      productGrossMargin: null,
      orderGrossMargin: null,
      netProfit: null,
      reason: 'Product purchase-cost linkage (COGS) and operational expense entries are not stored in the current database schema.',
    },
  };
};

// ── 6. Procurement & Farmer Intelligence ─────────────────────────────────────

const getProcurementAnalytics = async (filters, user) => {
  const { start, end, label } = filters.dateRange;
  const fullPii = canViewFullPII(user?.role);

  const fpWhere = {
    ...dateWhere('createdAt', start, end),
    ...(filters.farmerId ? { farmerId: filters.farmerId } : {}),
    ...(filters.category ? { category: filters.category } : {}),
  };
  const poWhere = buildPurchaseOrderWhere(filters, start, end);
  const enqWhere = {
    ...dateWhere('createdAt', start, end),
    ...(filters.farmerId ? { farmerId: filters.farmerId } : {}),
  };

  const [farmers, farmerProducts, enquiries, purchaseOrders] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'FARMER', ...(filters.farmerId ? { id: filters.farmerId } : {}) },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        farmerProfile: {
          select: {
            farmName: true,
            district: true,
            state: true,
            farmingType: true,
            verificationStatus: true,
          },
        },
      },
    }),
    prisma.farmerProduct.findMany({
      where: fpWhere,
      select: {
        id: true,
        farmerId: true,
        name: true,
        category: true,
        grade: true,
        isOrganic: true,
        availableQty: true,
        unit: true,
        expectedPrice: true,
        district: true,
        state: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.productEnquiry.findMany({
      where: enqWhere,
      select: { id: true, farmerId: true, status: true, reqQuantity: true, targetPrice: true, createdAt: true },
    }),
    prisma.purchaseOrder.findMany({
      where: poWhere,
      select: {
        id: true,
        poNumber: true,
        farmerId: true,
        quantity: true,
        agreedPrice: true,
        totalAmount: true,
        qualityGrade: true,
        procurementStatus: true,
        paymentStatus: true,
        expectedDate: true,
        rejectionReason: true,
        createdAt: true,
        updatedAt: true,
        farmerProduct: { select: { name: true, category: true, district: true, state: true } },
      },
    }),
  ]);

  const verifiedFarmers = farmers.filter((f) => f.farmerProfile?.verificationStatus === 'VERIFIED').length;
  const pendingVerification = farmers.filter((f) => !f.farmerProfile || f.farmerProfile.verificationStatus === 'PENDING').length;

  const approvedStatuses = ['SHORTLISTED', 'ENQUIRY_SENT', 'NEGOTIATION', 'PURCHASED', 'COMPLETED', 'PROCURED'];
  const approvedProducts = farmerProducts.filter((p) => approvedStatuses.includes(p.status)).length;
  const rejectedProducts = farmerProducts.filter((p) => p.status === 'REJECTED').length;
  const shortlistedProducts = farmerProducts.filter((p) => p.status === 'SHORTLISTED').length;

  const respondedEnquiries = enquiries.filter((e) => !['SENT', 'VIEWED', 'EXPIRED', 'CANCELLED'].includes(e.status)).length;
  const enquiryResponseRate = safePct(respondedEnquiries, enquiries.length);

  const validPOs = purchaseOrders.filter((po) => po.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK');
  const rejectedPOs = purchaseOrders.filter((po) => po.procurementStatus === 'REJECTED_AFTER_QUALITY_CHECK');
  const completedPOs = purchaseOrders.filter((po) => po.procurementStatus === 'COMPLETED');
  const totalProcurementValue = validPOs.reduce((s, po) => s + (po.totalAmount || 0), 0);

  // Avg lead time (days from PO createdAt to updatedAt for completed POs)
  const leadTimes = completedPOs.map((po) => daysBetween(po.createdAt, po.updatedAt)).filter((d) => d !== null);
  const avgLeadTimeDays = leadTimes.length > 0 ? round2(leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) : null;

  // On-time delivery performance
  const deliveryEvaluated = completedPOs.filter((po) => po.expectedDate);
  const onTimePOs = deliveryEvaluated.filter((po) => new Date(po.updatedAt) <= new Date(po.expectedDate)).length;
  const onTimeDeliveryRate = deliveryEvaluated.length > 0 ? safePct(onTimePOs, deliveryEvaluated.length) : null;

  // Aggregations
  const byProductMap = new Map();
  const byDistrictMap = new Map();
  const byStateMap = new Map();
  const byGradeMap = new Map();
  const farmerStats = new Map();
  const rejectedProductCounts = new Map();

  for (const f of farmers) {
    farmerStats.set(f.id, {
      farmerId: f.id,
      name: f.name,
      farmName: f.farmerProfile?.farmName || '—',
      location: [f.farmerProfile?.district, f.farmerProfile?.state].filter(Boolean).join(', ') || '—',
      contact: fullPii ? (f.phone || f.email) : maskPhone(f.phone) || maskEmail(f.email),
      verificationStatus: f.farmerProfile?.verificationStatus || 'PENDING',
      submissions: 0,
      approved: 0,
      rejected: 0,
      organicCount: 0,
      poCount: 0,
      completedPOs: 0,
      rejectedPOs: 0,
      procurementValue: 0,
      enquiries: 0,
    });
  }

  for (const p of farmerProducts) {
    const fs = farmerStats.get(p.farmerId);
    if (fs) {
      fs.submissions += 1;
      if (approvedStatuses.includes(p.status)) fs.approved += 1;
      if (p.status === 'REJECTED') fs.rejected += 1;
      if (p.isOrganic) fs.organicCount += 1;
    }
    const g = p.grade || 'Ungraded';
    byGradeMap.set(g, (byGradeMap.get(g) || 0) + 1);
    if (p.status === 'REJECTED') {
      rejectedProductCounts.set(p.name, (rejectedProductCounts.get(p.name) || 0) + 1);
    }
  }

  for (const e of enquiries) {
    const fs = farmerStats.get(e.farmerId);
    if (fs) fs.enquiries += 1;
  }

  for (const po of purchaseOrders) {
    const fs = farmerStats.get(po.farmerId);
    if (fs) {
      fs.poCount += 1;
      if (po.procurementStatus === 'COMPLETED') fs.completedPOs += 1;
      if (po.procurementStatus === 'REJECTED_AFTER_QUALITY_CHECK') fs.rejectedPOs += 1;
      else fs.procurementValue += po.totalAmount || 0;
    }
    const pName = po.farmerProduct?.name || 'Unknown Product';
    const pe = byProductMap.get(pName) || { product: pName, category: po.farmerProduct?.category || '—', quantity: 0, value: 0, poCount: 0 };
    pe.quantity += po.quantity || 0;
    if (po.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK') pe.value += po.totalAmount || 0;
    pe.poCount += 1;
    byProductMap.set(pName, pe);

    const dist = po.farmerProduct?.district || 'Unspecified';
    const de = byDistrictMap.get(dist) || { district: dist, value: 0, count: 0 };
    if (po.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK') de.value += po.totalAmount || 0;
    de.count += 1;
    byDistrictMap.set(dist, de);

    const st = po.farmerProduct?.state || 'Unspecified';
    const se = byStateMap.get(st) || { state: st, value: 0, count: 0 };
    if (po.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK') se.value += po.totalAmount || 0;
    se.count += 1;
    byStateMap.set(st, se);
  }

  const farmerLeaderboard = [...farmerStats.values()]
    .map((f) => {
      const approvalRate = f.submissions > 0 ? safePct(f.approved, f.submissions) : 0;
      const poFulfilRate = f.poCount > 0 ? safePct(f.completedPOs, f.poCount) : 0;
      const reliabilityScore = round2(approvalRate * 0.4 + poFulfilRate * 0.4 + (f.verificationStatus === 'VERIFIED' ? 20 : 0));
      return {
        ...f,
        procurementValue: round2(f.procurementValue),
        approvalRate,
        poFulfilRate,
        reliabilityScore,
      };
    })
    .sort((a, b) => b.procurementValue - a.procurementValue || b.reliabilityScore - a.reliabilityScore);

  const organicShare = safePct(farmerProducts.filter((p) => p.isOrganic).length, farmerProducts.length);

  return {
    meta: { period: label, piiProtected: !fullPii },
    kpis: {
      totalRegisteredFarmers: buildKpiMetric(farmers.length, null, 'Total Registry', { decimals: 0 }),
      verifiedFarmers: buildKpiMetric(verifiedFarmers, null, 'Total Registry', { decimals: 0 }),
      pendingVerification: buildKpiMetric(pendingVerification, null, 'Total Registry', { decimals: 0 }),
      totalSubmissions: buildKpiMetric(farmerProducts.length, null, label, { decimals: 0 }),
      approvedProducts: buildKpiMetric(approvedProducts, null, label, { decimals: 0 }),
      rejectedProducts: buildKpiMetric(rejectedProducts, null, label, { decimals: 0 }),
      shortlistedProducts: buildKpiMetric(shortlistedProducts, null, label, { decimals: 0 }),
      totalEnquiries: buildKpiMetric(enquiries.length, null, label, { decimals: 0 }),
      enquiryResponseRate: buildKpiMetric(enquiryResponseRate, null, label, { unit: 'percent', decimals: 1 }),
      totalPurchaseOrders: buildKpiMetric(purchaseOrders.length, null, label, { decimals: 0 }),
      totalProcurementValue: buildKpiMetric(totalProcurementValue, null, label, { unit: 'currency' }),
      procurementRejectionRate: buildKpiMetric(safePct(rejectedPOs.length, purchaseOrders.length), null, label, { unit: 'percent', decimals: 1 }),
      avgLeadTimeDays: buildKpiMetric(avgLeadTimeDays, null, label, { unit: 'days', dataAvailable: avgLeadTimeDays !== null }),
      onTimeDeliveryRate: buildKpiMetric(onTimeDeliveryRate, null, label, { unit: 'percent', dataAvailable: onTimeDeliveryRate !== null }),
      organicSharePercent: buildKpiMetric(organicShare, null, label, { unit: 'percent', decimals: 1 }),
    },
    byProduct: [...byProductMap.values()].sort((a, b) => b.value - a.value).map((x) => ({ ...x, value: round2(x.value), quantity: round2(x.quantity) })),
    byDistrict: [...byDistrictMap.values()].sort((a, b) => b.value - a.value).map((x) => ({ ...x, value: round2(x.value) })),
    byState: [...byStateMap.values()].sort((a, b) => b.value - a.value).map((x) => ({ ...x, value: round2(x.value) })),
    qualityBreakdown: [...byGradeMap.entries()].map(([grade, count]) => ({ grade, count })).sort((a, b) => b.count - a.count),
    frequentlyRejectedProducts: [...rejectedProductCounts.entries()]
      .map(([product, rejections]) => ({ product, rejections }))
      .sort((a, b) => b.rejections - a.rejections)
      .slice(0, 10),
    farmerLeaderboard: farmerLeaderboard.slice(0, 50),
    topPerformers: farmerLeaderboard.slice(0, 5),
    reliableSuppliers: [...farmerLeaderboard].sort((a, b) => b.reliabilityScore - a.reliabilityScore).slice(0, 5),
  };
};

// ── 7. Product & Inventory Intelligence ──────────────────────────────────────

const getProductAnalytics = async (filters) => {
  const { start, end, label } = filters.dateRange;
  const prodWhere = {
    ...(filters.productId ? { id: filters.productId } : {}),
    ...(filters.category ? { category: filters.category } : {}),
  };

  const [products, orderItems, quotationItems] = await Promise.all([
    prisma.product.findMany({
      where: prodWhere,
      select: {
        id: true,
        name: true,
        category: true,
        price: true,
        priceOnRequest: true,
        unit: true,
        stock: true,
        minimumOrderQuantity: true,
        isAvailable: true,
        isActive: true,
        exportAvailability: true,
        featuredProduct: true,
        taxRate: true,
      },
    }),
    prisma.orderItem.findMany({
      where: {
        order: { ...dateWhere('createdAt', start, end), status: { notIn: REVENUE_ORDER_EXCLUDED } },
        ...(filters.productId ? { productId: filters.productId } : {}),
      },
      select: { productId: true, quantity: true, subtotal: true, order: { select: { createdAt: true } } },
    }),
    prisma.quotationItem.findMany({
      where: {
        quotation: dateWhere('createdAt', start, end),
        ...(filters.productId ? { productId: filters.productId } : {}),
      },
      select: { productId: true, quantity: true, subtotal: true },
    }),
  ]);

  const map = new Map();
  for (const p of products) {
    map.set(p.id, {
      ...p,
      unitsSold: 0,
      revenue: 0,
      orderCount: 0,
      quotationCount: 0,
      quotedQty: 0,
      lowStock: p.stock <= Math.max(10, p.minimumOrderQuantity * 2),
      demandScore: 0,
    });
  }

  for (const oi of orderItems) {
    const entry = map.get(oi.productId);
    if (!entry) continue;
    entry.unitsSold += oi.quantity || 0;
    entry.revenue += oi.subtotal || 0;
    entry.orderCount += 1;
  }

  for (const qi of quotationItems) {
    const entry = map.get(qi.productId);
    if (!entry) continue;
    entry.quotationCount += 1;
    entry.quotedQty += qi.quantity || 0;
  }

  const enriched = [...map.values()].map((p) => ({
    ...p,
    revenue: round2(p.revenue),
    demandScore: p.unitsSold * 2 + p.quotationCount * 5,
    profitabilityNote: 'Unit cost not stored in schema',
  }));

  const categoryMap = new Map();
  for (const p of enriched) {
    const cat = p.category || 'Uncategorized';
    const ce = categoryMap.get(cat) || { category: cat, productCount: 0, unitsSold: 0, revenue: 0, quotations: 0, totalStock: 0 };
    ce.productCount += 1;
    ce.unitsSold += p.unitsSold;
    ce.revenue += p.revenue;
    ce.quotations += p.quotationCount;
    ce.totalStock += p.stock || 0;
    categoryMap.set(cat, ce);
  }

  // Demand trend across period
  const demandTrendMap = new Map();
  for (const oi of orderItems) {
    const k = bucketKeyForDate(oi.order.createdAt, filters.granularity);
    const e = demandTrendMap.get(k) || { period: k, units: 0, revenue: 0 };
    e.units += oi.quantity || 0;
    e.revenue += oi.subtotal || 0;
    demandTrendMap.set(k, e);
  }

  const activeCount = enriched.filter((p) => p.isActive).length;
  const lowStockItems = enriched.filter((p) => p.isActive && p.lowStock).sort((a, b) => a.stock - b.stock);

  return {
    meta: {
      period: label,
      inventoryTracked: true,
      inventoryNote: 'Stock levels are read from Product.stock. Product-level profit margins require unit cost records (not stored in schema).',
    },
    kpis: {
      totalProducts: buildKpiMetric(enriched.length, null, 'Catalog', { decimals: 0 }),
      activeProducts: buildKpiMetric(activeCount, null, 'Catalog', { decimals: 0 }),
      inactiveProducts: buildKpiMetric(enriched.length - activeCount, null, 'Catalog', { decimals: 0 }),
      lowStockAlerts: buildKpiMetric(lowStockItems.length, null, 'Current Stock', { decimals: 0 }),
      exportReadyProducts: buildKpiMetric(enriched.filter((p) => p.exportAvailability).length, null, 'Catalog', { decimals: 0 }),
      totalUnitsSold: buildKpiMetric(enriched.reduce((s, p) => s + p.unitsSold, 0), null, label, { decimals: 0 }),
    },
    products: enriched.sort((a, b) => b.revenue - a.revenue),
    bestSellers: [...enriched].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    slowMoving: [...enriched].filter((p) => p.isActive).sort((a, b) => a.unitsSold - b.unitsSold).slice(0, 10),
    lowStockItems,
    categoryPerformance: [...categoryMap.values()].sort((a, b) => b.revenue - a.revenue).map((c) => ({ ...c, revenue: round2(c.revenue) })),
    demandTrend: [...demandTrendMap.values()].sort((a, b) => a.period.localeCompare(b.period)).map((d) => ({ ...d, revenue: round2(d.revenue) })),
  };
};

// ── 8. Customer Intelligence – CRM Analytics ─────────────────────────────────

const getCustomerAnalytics = async (filters, user) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const fullPii = canViewFullPII(user?.role);

  const customers = await prisma.user.findMany({
    where: {
      role: 'CUSTOMER',
      ...(filters.customerId ? { id: filters.customerId } : {}),
      ...(filters.country ? { country: { equals: filters.country, mode: 'insensitive' } } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      companyName: true,
      city: true,
      state: true,
      country: true,
      createdAt: true,
      orders: {
        where: { status: { notIn: REVENUE_ORDER_EXCLUDED } },
        select: { id: true, totalAmount: true, createdAt: true, status: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  const now = Date.now();
  const NINETY_DAYS_MS = 90 * 86400000;
  const THIRTY_DAYS_MS = 30 * 86400000;

  let totalSpendAll = 0;
  let totalOrdersAll = 0;
  const acqMap = new Map();
  const locMap = new Map();
  const segmentCounts = {
    'New Customers': 0,
    'Regular Customers': 0,
    'High-Value Customers': 0,
    'Returning Customers': 0,
    'Inactive Customers': 0,
  };

  // Compute High-Value threshold dynamically (top quartile or >= 100,000 if sparse)
  const spends = customers
    .map((c) => c.orders.reduce((s, o) => s + (o.totalAmount || 0), 0))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  const hvThreshold = spends.length >= 4 ? spends[Math.floor(spends.length * 0.75)] : Math.max(100000, spends[spends.length - 1] || 100000);

  const customerRows = customers.map((c) => {
    const inPeriodOrders = start && end
      ? c.orders.filter((o) => {
          const t = new Date(o.createdAt).getTime();
          return t >= start.getTime() && t <= end.getTime();
        })
      : c.orders;

    const totalSpend = c.orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const periodSpend = inPeriodOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const orderCount = c.orders.length;
    const lastOrderDate = c.orders[0]?.createdAt || null;
    const isInactive = !lastOrderDate || (now - new Date(lastOrderDate).getTime()) > NINETY_DAYS_MS;
    const isNew = (now - new Date(c.createdAt).getTime()) <= THIRTY_DAYS_MS;

    let segment = 'Regular Customers';
    if (totalSpend >= hvThreshold && orderCount > 0) segment = 'High-Value Customers';
    else if (isInactive) segment = 'Inactive Customers';
    else if (isNew && orderCount <= 1) segment = 'New Customers';
    else if (orderCount >= 2) segment = 'Returning Customers';

    segmentCounts[segment] += 1;
    totalSpendAll += totalSpend;
    totalOrdersAll += orderCount;

    const acqKey = bucketKeyForDate(c.createdAt, filters.granularity);
    acqMap.set(acqKey, (acqMap.get(acqKey) || 0) + 1);

    const loc = c.country || c.state || c.city || 'Unspecified';
    const le = locMap.get(loc) || { location: loc, customers: 0, revenue: 0 };
    le.customers += 1;
    le.revenue += totalSpend;
    locMap.set(loc, le);

    return {
      id: c.id,
      name: c.name,
      company: c.companyName || '—',
      email: fullPii ? c.email : maskEmail(c.email),
      phone: fullPii ? (c.phone || '—') : maskPhone(c.phone),
      location: [c.city, c.country].filter(Boolean).join(', ') || '—',
      segment,
      orderCount,
      periodOrders: inPeriodOrders.length,
      totalSpend: round2(totalSpend),
      periodSpend: round2(periodSpend),
      avgOrderValue: orderCount > 0 ? round2(totalSpend / orderCount) : 0,
      lastOrderDate,
      joinedAt: c.createdAt,
    };
  });

  const activeCustomers = customerRows.filter((c) => c.segment !== 'Inactive Customers').length;
  const repeatCustomers = customerRows.filter((c) => c.orderCount >= 2).length;
  const newCustomers = start && end
    ? customerRows.filter((c) => {
        const t = new Date(c.joinedAt).getTime();
        return t >= start.getTime() && t <= end.getTime();
      }).length
    : customerRows.filter((c) => (now - new Date(c.joinedAt).getTime()) <= THIRTY_DAYS_MS).length;
  const prevNewCustomers = prevStart && prevEnd
    ? customerRows.filter((c) => {
        const t = new Date(c.joinedAt).getTime();
        return t >= prevStart.getTime() && t <= prevEnd.getTime();
      }).length
    : null;

  const buyingCustomers = customerRows.filter((c) => c.orderCount > 0).length;
  const retentionRate = safePct(repeatCustomers, buyingCustomers);
  const avgCustomerSpend = buyingCustomers > 0 ? totalSpendAll / buyingCustomers : 0;

  return {
    meta: {
      period: label,
      piiProtected: !fullPii,
      ltvMethodology: 'Historical cumulative order spend per buying customer (where orders exist).',
      highValueThreshold: round2(hvThreshold),
    },
    kpis: {
      totalCustomers: buildKpiMetric(customerRows.length, null, 'Total Registry', { decimals: 0 }),
      newCustomers: buildKpiMetric(newCustomers, prevNewCustomers, label, { decimals: 0 }),
      activeCustomers: buildKpiMetric(activeCustomers, null, 'Last 90 Days', { decimals: 0 }),
      inactiveCustomers: buildKpiMetric(segmentCounts['Inactive Customers'], null, 'No order >90 days', { decimals: 0 }),
      repeatCustomers: buildKpiMetric(repeatCustomers, null, '2+ Orders', { decimals: 0 }),
      retentionRate: buildKpiMetric(retentionRate, null, 'All Buyers', { unit: 'percent', decimals: 1 }),
      purchaseFrequency: buildKpiMetric(buyingCustomers > 0 ? totalOrdersAll / buyingCustomers : 0, null, 'All Buyers', { decimals: 2 }),
      avgCustomerSpending: buildKpiMetric(avgCustomerSpend, null, 'Historical LTV', { unit: 'currency' }),
    },
    segments: Object.entries(segmentCounts).map(([segment, count]) => ({ segment, count })),
    acquisitionTrend: [...acqMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, count]) => ({ period, count })),
    byLocation: [...locMap.values()].sort((a, b) => b.revenue - a.revenue).map((l) => ({ ...l, revenue: round2(l.revenue) })),
    topCustomers: [...customerRows].sort((a, b) => b.totalSpend - a.totalSpend).slice(0, 25),
  };
};

// ── 9. Quotation Intelligence ────────────────────────────────────────────────

const getQuotationAnalytics = async (filters) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const where = {
    ...dateWhere('createdAt', start, end),
    ...(filters.customerId ? { userId: filters.customerId } : {}),
    ...(filters.currency ? { currency: filters.currency } : {}),
  };
  const prevWhere = prevStart ? { ...dateWhere('createdAt', prevStart, prevEnd), ...(filters.customerId ? { userId: filters.customerId } : {}) } : null;

  const [quotations, prevQuotes, convertedOrdersCount] = await Promise.all([
    prisma.quotation.findMany({
      where,
      select: {
        id: true,
        quotationNumber: true,
        status: true,
        totalAmount: true,
        currency: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, companyName: true } },
        items: { select: { quantity: true, subtotal: true, product: { select: { id: true, name: true } } } },
        history: { select: { status: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prevWhere ? prisma.quotation.findMany({ where: prevWhere, select: { status: true, totalAmount: true } }) : Promise.resolve(null),
    prisma.order.count({
      where: {
        ...dateWhere('createdAt', start, end),
        internalNotes: { contains: 'Generated from Quotation' },
      },
    }),
  ]);

  const statusCounts = {};
  const byCustomer = new Map();
  const byProduct = new Map();
  const responseHours = [];

  let everSent = 0;
  let everViewed = 0;
  let everNegotiation = 0;
  let everAccepted = 0;
  let everRejected = 0;

  for (const q of quotations) {
    statusCounts[q.status] = (statusCounts[q.status] || 0) + 1;
    const histStatuses = new Set(q.history.map((h) => h.status));
    histStatuses.add(q.status);

    if (histStatuses.has('SENT') || histStatuses.has('VIEWED') || histStatuses.has('ACCEPTED') || histStatuses.has('REJECTED')) everSent += 1;
    if (histStatuses.has('VIEWED') || histStatuses.has('ACCEPTED')) everViewed += 1;
    if (histStatuses.has('NEGOTIATION')) everNegotiation += 1;
    if (histStatuses.has('ACCEPTED')) everAccepted += 1;
    if (histStatuses.has('REJECTED') || histStatuses.has('CANCELLED')) everRejected += 1;

    const sentEvt = q.history.find((h) => h.status === 'SENT');
    if (sentEvt) {
      const hrs = (new Date(sentEvt.createdAt).getTime() - new Date(q.createdAt).getTime()) / 3600000;
      if (hrs >= 0) responseHours.push(hrs);
    }

    if (q.user) {
      const ce = byCustomer.get(q.user.id) || {
        customerId: q.user.id,
        name: q.user.companyName ? `${q.user.name} (${q.user.companyName})` : q.user.name,
        total: 0,
        accepted: 0,
        rejected: 0,
        value: 0,
      };
      ce.total += 1;
      if (q.status === 'ACCEPTED') ce.accepted += 1;
      if (q.status === 'REJECTED' || q.status === 'CANCELLED') ce.rejected += 1;
      ce.value += q.totalAmount || 0;
      byCustomer.set(q.user.id, ce);
    }

    for (const item of q.items || []) {
      if (!item.product) continue;
      const pe = byProduct.get(item.product.id) || { productId: item.product.id, name: item.product.name, quotes: 0, qty: 0, value: 0 };
      pe.quotes += 1;
      pe.qty += item.quantity || 0;
      pe.value += item.subtotal || 0;
      byProduct.set(item.product.id, pe);
    }
  }

  const total = quotations.length;
  const accepted = statusCounts.ACCEPTED || 0;
  const pending = (statusCounts.DRAFT || 0) + (statusCounts.SENT || 0) + (statusCounts.VIEWED || 0) + (statusCounts.NEGOTIATION || 0);
  const avgValue = total > 0 ? quotations.reduce((s, q) => s + (q.totalAmount || 0), 0) / total : 0;
  const avgResponseHours = responseHours.length > 0 ? round2(responseHours.reduce((a, b) => a + b, 0) / responseHours.length) : null;

  const prevTotal = prevQuotes ? prevQuotes.length : null;
  const prevAccepted = prevQuotes ? prevQuotes.filter((q) => q.status === 'ACCEPTED').length : null;

  return {
    meta: { period: label },
    kpis: {
      totalQuotations: buildKpiMetric(total, prevTotal, label, { decimals: 0 }),
      pendingQuotations: buildKpiMetric(pending, null, label, { decimals: 0 }),
      acceptedQuotations: buildKpiMetric(accepted, prevAccepted, label, { decimals: 0 }),
      rejectedQuotations: buildKpiMetric(statusCounts.REJECTED || 0, null, label, { decimals: 0 }),
      expiredQuotations: buildKpiMetric(statusCounts.EXPIRED || 0, null, label, { decimals: 0 }),
      convertedQuotations: buildKpiMetric(convertedOrdersCount, null, label, { decimals: 0 }),
      conversionRate: buildKpiMetric(safePct(accepted, total), prevTotal !== null ? safePct(prevAccepted || 0, prevTotal) : null, label, { unit: 'percent', decimals: 1 }),
      avgQuotationValue: buildKpiMetric(avgValue, null, label, { unit: 'currency' }),
      avgResponseHours: buildKpiMetric(avgResponseHours, null, label, { unit: 'hours', dataAvailable: avgResponseHours !== null }),
    },
    funnel: [
      { stage: 'Generated', count: total },
      { stage: 'Sent', count: everSent },
      { stage: 'Viewed', count: everViewed },
      { stage: 'Negotiation', count: everNegotiation },
      { stage: 'Accepted', count: everAccepted },
      { stage: 'Converted to Order', count: convertedOrdersCount },
      { stage: 'Rejected / Cancelled', count: everRejected },
    ],
    byStatus: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    byCustomer: [...byCustomer.values()]
      .sort((a, b) => b.value - a.value)
      .slice(0, 15)
      .map((c) => ({ ...c, value: round2(c.value), conversionRate: safePct(c.accepted, c.total) })),
    byProduct: [...byProduct.values()].sort((a, b) => b.quotes - a.quotes).slice(0, 15).map((p) => ({ ...p, value: round2(p.value) })),
    lostQuotations: quotations
      .filter((q) => ['REJECTED', 'EXPIRED', 'CANCELLED'].includes(q.status))
      .slice(0, 20)
      .map((q) => ({
        quotationNumber: q.quotationNumber,
        customer: q.user?.name || '—',
        status: q.status,
        value: round2(q.totalAmount),
        date: q.updatedAt,
      })),
  };
};

// ── 10. Order & Operational Intelligence ─────────────────────────────────────

const getOrderAnalytics = async (filters) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const where = buildOrderWhere(filters, start, end);
  const prevWhere = prevStart ? buildOrderWhere(filters, prevStart, prevEnd) : null;

  const [orders, prevCount] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        preferredDeliveryDate: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { name: true, companyName: true } },
        history: { select: { newStatus: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prevWhere ? prisma.order.count({ where: prevWhere }) : Promise.resolve(null),
  ]);

  const now = Date.now();
  const DELAY_DAYS_THRESHOLD = 7;
  const statusCounts = {};
  const trendMap = new Map();
  const processingDays = [];
  const delayedOrders = [];

  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    const k = bucketKeyForDate(o.createdAt, filters.granularity);
    const te = trendMap.get(k) || { period: k, total: 0, completed: 0, cancelled: 0, revenue: 0 };
    te.total += 1;
    if (o.status === 'COMPLETED') te.completed += 1;
    if (o.status === 'CANCELLED') te.cancelled += 1;
    if (o.status !== 'CANCELLED') te.revenue += o.totalAmount || 0;
    trendMap.set(k, te);

    if (o.status === 'COMPLETED') {
      const d = daysBetween(o.createdAt, o.updatedAt);
      if (d !== null) processingDays.push(d);
    }

    const isOpen = !['COMPLETED', 'CANCELLED'].includes(o.status);
    if (isOpen) {
      const prefDate = o.preferredDeliveryDate ? new Date(o.preferredDeliveryDate) : null;
      const ageDays = Math.floor((now - new Date(o.createdAt).getTime()) / 86400000);
      const pastPreferred = prefDate && !Number.isNaN(prefDate.getTime()) && prefDate.getTime() < now;
      if (pastPreferred || ageDays > DELAY_DAYS_THRESHOLD) {
        delayedOrders.push({
          id: o.id,
          orderNumber: o.orderNumber,
          customer: o.user?.companyName || o.user?.name || '—',
          status: o.status,
          amount: round2(o.totalAmount),
          ageDays,
          preferredDeliveryDate: o.preferredDeliveryDate || null,
          reason: pastPreferred ? 'Past preferred delivery date' : `Open > ${DELAY_DAYS_THRESHOLD} days`,
        });
      }
    }
  }

  const total = orders.length;
  const completed = statusCounts.COMPLETED || 0;
  const cancelled = statusCounts.CANCELLED || 0;
  const activeCount = total - cancelled;
  const avgProcDays = processingDays.length > 0 ? round2(processingDays.reduce((a, b) => a + b, 0) / processingDays.length) : null;

  // Bottlenecks: open orders grouped by status
  const bottlenecks = ['PENDING', 'QUOTED', 'CONFIRMED', 'PROCESSING', 'READY_TO_SHIP', 'SHIPPED'].map((st) => ({
    status: st,
    count: statusCounts[st] || 0,
  }));

  return {
    meta: { period: label, delayRule: `Open orders past preferredDeliveryDate OR older than ${DELAY_DAYS_THRESHOLD} days.` },
    kpis: {
      totalOrders: buildKpiMetric(total, prevCount, label, { decimals: 0 }),
      pendingOrders: buildKpiMetric(statusCounts.PENDING || 0, null, label, { decimals: 0 }),
      confirmedOrders: buildKpiMetric(statusCounts.CONFIRMED || 0, null, label, { decimals: 0 }),
      processingOrders: buildKpiMetric(statusCounts.PROCESSING || 0, null, label, { decimals: 0 }),
      completedOrders: buildKpiMetric(completed, null, label, { decimals: 0 }),
      cancelledOrders: buildKpiMetric(cancelled, null, label, { decimals: 0 }),
      delayedOrders: buildKpiMetric(delayedOrders.length, null, label, { decimals: 0 }),
      fulfilmentRate: buildKpiMetric(safePct(completed, activeCount), null, label, { unit: 'percent', decimals: 1 }),
      cancellationRate: buildKpiMetric(safePct(cancelled, total), null, label, { unit: 'percent', decimals: 1 }),
      avgProcessingDays: buildKpiMetric(avgProcDays, null, label, { unit: 'days', dataAvailable: avgProcDays !== null }),
    },
    bottlenecks,
    statusTrends: [...trendMap.values()].sort((a, b) => a.period.localeCompare(b.period)).map((t) => ({ ...t, revenue: round2(t.revenue) })),
    delayedOrders: delayedOrders.sort((a, b) => b.ageDays - a.ageDays).slice(0, 25),
    orderRevenueSample: orders
      .filter((o) => o.status !== 'CANCELLED')
      .slice(0, 20)
      .map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.user?.name || '—',
        status: o.status,
        amount: round2(o.totalAmount),
        createdAt: o.createdAt,
      })),
  };
};

// ── 11. Export & Shipment Intelligence ───────────────────────────────────────

const getShipmentExportAnalytics = async (filters) => {
  const { start, end, label } = filters.dateRange;
  const where = {
    ...dateWhere('createdAt', start, end),
    ...(filters.shipmentStatus ? { status: filters.shipmentStatus } : {}),
    ...(filters.country ? { order: { country: { equals: filters.country, mode: 'insensitive' } } } : {}),
  };

  const shipments = await prisma.shipment.findMany({
    where,
    select: {
      id: true,
      shipmentNumber: true,
      status: true,
      carrier: true,
      portOfLoading: true,
      portOfDischarge: true,
      etd: true,
      eta: true,
      incoterms: true,
      currency: true,
      createdAt: true,
      updatedAt: true,
      documents: { select: { type: true } },
      order: {
        select: {
          id: true,
          orderNumber: true,
          totalAmount: true,
          country: true,
          orderItems: { select: { quantity: true, subtotal: true, product: { select: { name: true, category: true } } } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const now = Date.now();
  const REQUIRED_DOC_TYPES = ['COMMERCIAL_INVOICE', 'PACKING_LIST', 'BILL_OF_LADING'];
  const statusCounts = {};
  const countryMap = new Map();
  const productMap = new Map();
  const docTypeMap = new Map();
  const processingDays = [];
  const delayedShipments = [];
  const distinctExportOrders = new Set();
  let exportRevenue = 0;

  for (const sh of shipments) {
    statusCounts[sh.status] = (statusCounts[sh.status] || 0) + 1;
    if (sh.order && !distinctExportOrders.has(sh.order.id)) {
      distinctExportOrders.add(sh.order.id);
      exportRevenue += sh.order.totalAmount || 0;
    }

    const dest = sh.order?.country || sh.portOfDischarge || 'Unspecified';
    const ce = countryMap.get(dest) || { country: dest, shipments: 0, revenue: 0, delivered: 0 };
    ce.shipments += 1;
    ce.revenue += sh.order?.totalAmount || 0;
    if (sh.status === 'DELIVERED') ce.delivered += 1;
    countryMap.set(dest, ce);

    for (const oi of sh.order?.orderItems || []) {
      if (!oi.product) continue;
      const pe = productMap.get(oi.product.name) || { product: oi.product.name, category: oi.product.category, quantity: 0, revenue: 0 };
      pe.quantity += oi.quantity || 0;
      pe.revenue += oi.subtotal || 0;
      productMap.set(oi.product.name, pe);
    }

    for (const doc of sh.documents || []) {
      docTypeMap.set(doc.type, (docTypeMap.get(doc.type) || 0) + 1);
    }

    if (sh.status === 'DELIVERED') {
      const d = daysBetween(sh.createdAt, sh.updatedAt);
      if (d !== null) processingDays.push(d);
    } else if (sh.eta && new Date(sh.eta).getTime() < now) {
      delayedShipments.push({
        shipmentNumber: sh.shipmentNumber,
        orderNumber: sh.order?.orderNumber || '—',
        status: sh.status,
        destination: dest,
        eta: sh.eta,
        daysDelayed: Math.floor((now - new Date(sh.eta).getTime()) / 86400000),
      });
    }
  }

  const delivered = statusCounts.DELIVERED || 0;
  const pending = (statusCounts.READY_TO_SHIP || 0);
  const completeDocShipments = shipments.filter((sh) => {
    const types = new Set((sh.documents || []).map((d) => d.type));
    return REQUIRED_DOC_TYPES.every((t) => types.has(t));
  }).length;
  const avgProcDays = processingDays.length > 0 ? round2(processingDays.reduce((a, b) => a + b, 0) / processingDays.length) : null;

  return {
    meta: {
      period: label,
      exportRule: 'Only orders backed by at least one Shipment record are counted as export orders.',
    },
    kpis: {
      totalExportOrders: buildKpiMetric(distinctExportOrders.size, null, label, { decimals: 0 }),
      totalShipments: buildKpiMetric(shipments.length, null, label, { decimals: 0 }),
      pendingShipments: buildKpiMetric(pending, null, label, { decimals: 0 }),
      completedShipments: buildKpiMetric(delivered, null, label, { decimals: 0 }),
      delayedShipments: buildKpiMetric(delayedShipments.length, null, label, { decimals: 0 }),
      exportRevenue: buildKpiMetric(exportRevenue, null, label, { unit: 'currency' }),
      fulfilmentRate: buildKpiMetric(safePct(delivered, shipments.length), null, label, { unit: 'percent', decimals: 1 }),
      docCompletenessRate: buildKpiMetric(safePct(completeDocShipments, shipments.length), null, label, { unit: 'percent', decimals: 1 }),
      avgProcessingDays: buildKpiMetric(avgProcDays, null, label, { unit: 'days', dataAvailable: avgProcDays !== null }),
    },
    byStatus: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    byDestination: [...countryMap.values()].sort((a, b) => b.revenue - a.revenue).map((c) => ({ ...c, revenue: round2(c.revenue) })),
    byProduct: [...productMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 12).map((p) => ({ ...p, revenue: round2(p.revenue) })),
    documentStatus: [...docTypeMap.entries()].map(([type, count]) => ({ type, count })),
    delayedShipments,
  };
};

// ── 12. Marketing & Growth (Honest Integration Scope) ────────────────────────

const getMarketingAnalytics = async (filters) => {
  const { start, end, prevStart, prevEnd, label } = filters.dateRange;
  const where = dateWhere('createdAt', start, end);
  const prevWhere = prevStart ? dateWhere('createdAt', prevStart, prevEnd) : null;

  const [messages, prevMessages, newCustomers] = await Promise.all([
    prisma.contactMessage.findMany({ where, select: { id: true, subject: true, isRead: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
    prevWhere ? prisma.contactMessage.count({ where: prevWhere }) : Promise.resolve(null),
    prisma.user.count({ where: { role: 'CUSTOMER', ...where } }),
  ]);

  const trendMap = new Map();
  for (const m of messages) {
    const k = bucketKeyForDate(m.createdAt, filters.granularity);
    trendMap.set(k, (trendMap.get(k) || 0) + 1);
  }

  return {
    meta: {
      period: label,
      externalAnalyticsConfigured: false,
      unconfiguredNote: 'Google Analytics / Search Console / Ad Campaign credentials are not configured in server/.env. Website visitor, bounce rate, traffic source, and marketing ROI metrics are intentionally omitted rather than fabricated.',
    },
    kpis: {
      enquirySubmissions: buildKpiMetric(messages.length, prevMessages, label, { decimals: 0 }),
      unreadEnquiries: buildKpiMetric(messages.filter((m) => !m.isRead).length, null, label, { decimals: 0 }),
      newRegistrations: buildKpiMetric(newCustomers, null, label, { decimals: 0 }),
      websiteVisitors: buildKpiMetric(null, null, label, { dataAvailable: false, note: 'Requires GA4 credentials' }),
      marketingRoi: buildKpiMetric(null, null, label, { dataAvailable: false, unit: 'percent', note: 'Requires ad campaign spend data' }),
    },
    enquiryTrend: [...trendMap.entries()].map(([period, enquiries]) => ({ period, enquiries })),
  };
};

module.exports = {
  getFilterOptions,
  getExecutiveOverview,
  getSalesAnalytics,
  getFinancialAnalytics,
  getProcurementAnalytics,
  getProductAnalytics,
  getCustomerAnalytics,
  getQuotationAnalytics,
  getOrderAnalytics,
  getShipmentExportAnalytics,
  getMarketingAnalytics,
};
