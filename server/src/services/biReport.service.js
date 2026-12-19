/**
 * Centralized 15-Report Generator for Master BI.
 * Every report reads directly from real PostgreSQL records via Prisma,
 * supports date filtering, search, sorting, pagination, and summary totals.
 */

const prisma = require('../prisma');
const { dateWhere, bucketKeyForDate } = require('../utils/biFilters');
const { canViewFullPII, maskEmail, maskPhone } = require('../utils/biPermissions');

const REPORT_CATALOG = [
  { key: 'sales', title: 'Sales Report', category: 'Commercial', description: 'Order-level sales excluding cancelled orders' },
  { key: 'revenue', title: 'Revenue Report', category: 'Financial', description: 'Period-wise collected revenue vs billed sales' },
  { key: 'financial', title: 'Financial Report', category: 'Financial', description: 'Invoiced totals, payments received, balances & tax' },
  { key: 'customer', title: 'Customer Report', category: 'CRM', description: 'Registered customer lifetime spend and order counts' },
  { key: 'product', title: 'Product Performance Report', category: 'Catalog', description: 'Units sold, revenue, stock levels & RFQ demand' },
  { key: 'procurement', title: 'Procurement Report', category: 'Supply Chain', description: 'Purchase orders issued to farmers with status & value' },
  { key: 'farmer', title: 'Farmer Performance Report', category: 'Supply Chain', description: 'Farmer registry, verification, submissions & PO fulfilment' },
  { key: 'quotation', title: 'Quotation Report', category: 'Commercial', description: 'All RFQs/quotations, statuses, values & customer demand' },
  { key: 'order', title: 'Order Report', category: 'Operations', description: 'Full order lifecycle records with customer and value' },
  { key: 'payment', title: 'Payment Report', category: 'Financial', description: 'Actual Payment gateway/manual transaction records' },
  { key: 'invoice', title: 'Invoice Report', category: 'Financial', description: 'Commercial & tax invoices with paid/balance amounts' },
  { key: 'shipment', title: 'Shipment Report', category: 'Logistics', description: 'All shipment records, carriers, ports & ETAs' },
  { key: 'export', title: 'Export Report', category: 'Logistics', description: 'Shipment-backed export orders, destinations & documents' },
  { key: 'tax', title: 'Tax Report', category: 'Financial', description: 'CGST, SGST, IGST & treatment-wise tax breakdown' },
  { key: 'growth', title: 'Business Growth Report', category: 'Executive', description: 'Monthly orders, sales, customers & contact enquiries' },
];

const r2 = (n) => Number((Number(n) || 0).toFixed(2));
const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '—');

const applySearchSortPaginate = (rows, columns, filters, exportAll = false) => {
  let result = rows;
  if (filters.search) {
    const q = filters.search.toLowerCase();
    result = result.filter((row) =>
      columns.some((col) => String(row[col.key] ?? '').toLowerCase().includes(q))
    );
  }
  if (filters.sortBy && columns.some((c) => c.key === filters.sortBy)) {
    const k = filters.sortBy;
    const dir = filters.sortOrder === 'asc' ? 1 : -1;
    result = [...result].sort((a, b) => {
      const av = a[k] ?? '';
      const bv = b[k] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }

  const total = result.length;
  if (exportAll) {
    return { rows: result, total, page: 1, limit: total || 1, totalPages: 1 };
  }
  const startIdx = (filters.page - 1) * filters.limit;
  return {
    rows: result.slice(startIdx, startIdx + filters.limit),
    total,
    page: filters.page,
    limit: filters.limit,
    totalPages: Math.max(1, Math.ceil(total / filters.limit)),
  };
};

const generateReport = async (reportType, filters, user, opts = {}) => {
  const catalog = REPORT_CATALOG.find((r) => r.key === reportType);
  if (!catalog) {
    const err = new Error(`Unknown report type: ${reportType}`);
    err.status = 404;
    throw err;
  }

  const { start, end, label } = filters.dateRange;
  const fullPii = canViewFullPII(user?.role);

  let columns = [];
  let rawRows = [];
  let summary = {};
  let chartData = [];

  switch (reportType) {
    case 'sales': {
      const orders = await prisma.order.findMany({
        where: { ...dateWhere('createdAt', start, end), status: { not: 'CANCELLED' }, ...(filters.orderStatus ? { status: filters.orderStatus } : {}), ...(filters.country ? { country: { equals: filters.country, mode: 'insensitive' } } : {}) },
        include: { user: { select: { name: true, companyName: true } }, orderItems: { select: { quantity: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'country', label: 'Country' },
        { key: 'status', label: 'Status' },
        { key: 'items', label: 'Units', type: 'number' },
        { key: 'amount', label: 'Amount (INR)', type: 'currency' },
      ];
      rawRows = orders.map((o) => ({
        orderNumber: o.orderNumber,
        date: fmtDate(o.createdAt),
        customer: o.user?.companyName || o.user?.name || '—',
        country: o.country || '—',
        status: o.status,
        items: o.orderItems.reduce((s, i) => s + (i.quantity || 0), 0),
        amount: r2(o.totalAmount),
      }));
      const totalAmt = rawRows.reduce((s, r) => s + r.amount, 0);
      summary = { totalOrders: rawRows.length, totalSales: r2(totalAmt), avgOrderValue: rawRows.length ? r2(totalAmt / rawRows.length) : 0 };
      const cm = new Map();
      rawRows.forEach((r) => cm.set(r.date.slice(0, 7), r2((cm.get(r.date.slice(0, 7)) || 0) + r.amount)));
      chartData = [...cm.entries()].sort().map(([name, value]) => ({ name, value }));
      break;
    }

    case 'revenue': {
      const [orders, payments] = await Promise.all([
        prisma.order.findMany({ where: { ...dateWhere('createdAt', start, end), status: { not: 'CANCELLED' } }, select: { createdAt: true, totalAmount: true } }),
        prisma.payment.findMany({ where: { ...dateWhere('createdAt', start, end), paymentStatus: { in: ['PAID', 'COMPLETED', 'SUCCESS'] } }, select: { createdAt: true, amount: true } }),
      ]);
      const bm = new Map();
      for (const o of orders) {
        const k = bucketKeyForDate(o.createdAt, filters.granularity);
        const e = bm.get(k) || { period: k, orders: 0, orderSales: 0, paymentsReceived: 0 };
        e.orders += 1;
        e.orderSales += o.totalAmount || 0;
        bm.set(k, e);
      }
      for (const p of payments) {
        const k = bucketKeyForDate(p.createdAt, filters.granularity);
        const e = bm.get(k) || { period: k, orders: 0, orderSales: 0, paymentsReceived: 0 };
        e.paymentsReceived += p.amount || 0;
        bm.set(k, e);
      }
      columns = [
        { key: 'period', label: 'Period' },
        { key: 'orders', label: 'Orders', type: 'number' },
        { key: 'orderSales', label: 'Order Sales (INR)', type: 'currency' },
        { key: 'paymentsReceived', label: 'Payments Collected (INR)', type: 'currency' },
        { key: 'variance', label: 'Uncollected Gap (INR)', type: 'currency' },
      ];
      rawRows = [...bm.values()].sort((a, b) => a.period.localeCompare(b.period)).map((e) => ({
        period: e.period,
        orders: e.orders,
        orderSales: r2(e.orderSales),
        paymentsReceived: r2(e.paymentsReceived),
        variance: r2(e.orderSales - e.paymentsReceived),
      }));
      summary = {
        totalOrderSales: r2(rawRows.reduce((s, r) => s + r.orderSales, 0)),
        totalPaymentsCollected: r2(rawRows.reduce((s, r) => s + r.paymentsReceived, 0)),
        periods: rawRows.length,
      };
      chartData = rawRows.map((r) => ({ name: r.period, value: r.paymentsReceived, secondary: r.orderSales }));
      break;
    }

    case 'financial': {
      const invoices = await prisma.invoice.findMany({
        where: { ...dateWhere('invoiceDate', start, end), status: { not: 'CANCELLED' }, ...(filters.currency ? { currency: filters.currency } : {}) },
        include: { user: { select: { name: true, companyName: true } } },
        orderBy: { invoiceDate: 'desc' },
      });
      columns = [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'currency', label: 'Currency' },
        { key: 'taxableAmount', label: 'Taxable', type: 'currency' },
        { key: 'totalTax', label: 'Tax', type: 'currency' },
        { key: 'grandTotal', label: 'Grand Total', type: 'currency' },
        { key: 'amountPaid', label: 'Paid', type: 'currency' },
        { key: 'balanceDue', label: 'Balance Due', type: 'currency' },
        { key: 'paymentStatus', label: 'Payment Status' },
      ];
      rawRows = invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        date: fmtDate(i.invoiceDate),
        customer: i.user?.companyName || i.user?.name || '—',
        currency: i.currency,
        taxableAmount: r2(i.taxableAmount),
        totalTax: r2(i.totalTax),
        grandTotal: r2(i.grandTotal),
        amountPaid: r2(i.amountPaid),
        balanceDue: r2(i.balanceDue),
        paymentStatus: i.paymentStatus,
      }));
      summary = {
        totalInvoiced: r2(rawRows.reduce((s, r) => s + r.grandTotal, 0)),
        totalPaid: r2(rawRows.reduce((s, r) => s + r.amountPaid, 0)),
        totalBalanceDue: r2(rawRows.reduce((s, r) => s + r.balanceDue, 0)),
        totalTax: r2(rawRows.reduce((s, r) => s + r.totalTax, 0)),
        note: 'Operational expenses and net profit omitted (no expense/COGS ledger exists).',
      };
      chartData = [
        { name: 'Invoiced', value: summary.totalInvoiced },
        { name: 'Paid', value: summary.totalPaid },
        { name: 'Balance Due', value: summary.totalBalanceDue },
        { name: 'Total Tax', value: summary.totalTax },
      ];
      break;
    }

    case 'customer': {
      const users = await prisma.user.findMany({
        where: { role: 'CUSTOMER', ...dateWhere('createdAt', start, end) },
        select: {
          name: true,
          companyName: true,
          email: true,
          phone: true,
          city: true,
          country: true,
          createdAt: true,
          orders: { where: { status: { not: 'CANCELLED' } }, select: { totalAmount: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'name', label: 'Customer' },
        { key: 'company', label: 'Company' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'location', label: 'Location' },
        { key: 'orders', label: 'Orders', type: 'number' },
        { key: 'totalSpend', label: 'Total Spend (INR)', type: 'currency' },
        { key: 'joined', label: 'Joined' },
      ];
      rawRows = users.map((u) => ({
        name: u.name,
        company: u.companyName || '—',
        email: fullPii ? u.email : maskEmail(u.email),
        phone: fullPii ? (u.phone || '—') : maskPhone(u.phone),
        location: [u.city, u.country].filter(Boolean).join(', ') || '—',
        orders: u.orders.length,
        totalSpend: r2(u.orders.reduce((s, o) => s + (o.totalAmount || 0), 0)),
        joined: fmtDate(u.createdAt),
      }));
      summary = {
        totalCustomers: rawRows.length,
        totalCustomerSpend: r2(rawRows.reduce((s, r) => s + r.totalSpend, 0)),
        repeatCustomers: rawRows.filter((r) => r.orders >= 2).length,
      };
      chartData = [...rawRows].sort((a, b) => b.totalSpend - a.totalSpend).slice(0, 8).map((r) => ({ name: r.name, value: r.totalSpend }));
      break;
    }

    case 'product': {
      const products = await prisma.product.findMany({
        where: filters.category ? { category: filters.category } : {},
        include: {
          orderItems: { where: { order: { ...dateWhere('createdAt', start, end), status: { not: 'CANCELLED' } } }, select: { quantity: true, subtotal: true } },
          quotationItems: { where: { quotation: dateWhere('createdAt', start, end) }, select: { id: true } },
        },
        orderBy: { name: 'asc' },
      });
      columns = [
        { key: 'name', label: 'Product' },
        { key: 'category', label: 'Category' },
        { key: 'price', label: 'Unit Price', type: 'currency' },
        { key: 'stock', label: 'Stock', type: 'number' },
        { key: 'unitsSold', label: 'Units Sold', type: 'number' },
        { key: 'revenue', label: 'Revenue (INR)', type: 'currency' },
        { key: 'quotations', label: 'RFQs', type: 'number' },
        { key: 'status', label: 'Status' },
      ];
      rawRows = products.map((p) => ({
        name: p.name,
        category: p.category,
        price: r2(p.price),
        stock: p.stock,
        unitsSold: p.orderItems.reduce((s, i) => s + (i.quantity || 0), 0),
        revenue: r2(p.orderItems.reduce((s, i) => s + (i.subtotal || 0), 0)),
        quotations: p.quotationItems.length,
        status: p.isActive ? 'ACTIVE' : 'INACTIVE',
      }));
      summary = {
        totalProducts: rawRows.length,
        totalUnitsSold: rawRows.reduce((s, r) => s + r.unitsSold, 0),
        totalRevenue: r2(rawRows.reduce((s, r) => s + r.revenue, 0)),
        lowStockCount: rawRows.filter((r) => r.status === 'ACTIVE' && r.stock <= 10).length,
      };
      chartData = [...rawRows].sort((a, b) => b.revenue - a.revenue).slice(0, 8).map((r) => ({ name: r.name, value: r.revenue }));
      break;
    }

    case 'procurement': {
      const pos = await prisma.purchaseOrder.findMany({
        where: { ...dateWhere('createdAt', start, end), ...(filters.farmerId ? { farmerId: filters.farmerId } : {}) },
        include: { farmer: { select: { name: true } }, farmerProduct: { select: { name: true, category: true, district: true, state: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'poNumber', label: 'PO #' },
        { key: 'date', label: 'Date' },
        { key: 'farmer', label: 'Farmer' },
        { key: 'product', label: 'Product' },
        { key: 'location', label: 'District / State' },
        { key: 'quantity', label: 'Qty', type: 'number' },
        { key: 'agreedPrice', label: 'Unit Price', type: 'currency' },
        { key: 'totalAmount', label: 'Total (INR)', type: 'currency' },
        { key: 'procurementStatus', label: 'Status' },
        { key: 'paymentStatus', label: 'Payment' },
      ];
      rawRows = pos.map((po) => ({
        poNumber: po.poNumber,
        date: fmtDate(po.createdAt),
        farmer: po.farmer?.name || '—',
        product: po.farmerProduct?.name || '—',
        location: [po.farmerProduct?.district, po.farmerProduct?.state].filter(Boolean).join(', ') || '—',
        quantity: r2(po.quantity),
        agreedPrice: r2(po.agreedPrice),
        totalAmount: r2(po.totalAmount),
        procurementStatus: po.procurementStatus,
        paymentStatus: po.paymentStatus,
      }));
      summary = {
        totalPOs: rawRows.length,
        totalProcurementValue: r2(rawRows.filter((r) => r.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK').reduce((s, r) => s + r.totalAmount, 0)),
        completedPOs: rawRows.filter((r) => r.procurementStatus === 'COMPLETED').length,
      };
      chartData = [...rawRows].slice(0, 8).map((r) => ({ name: r.poNumber, value: r.totalAmount }));
      break;
    }

    case 'farmer': {
      const farmers = await prisma.user.findMany({
        where: { role: 'FARMER' },
        select: {
          name: true,
          email: true,
          phone: true,
          farmerProfile: { select: { farmName: true, district: true, state: true, verificationStatus: true } },
          farmerProducts: { select: { status: true } },
          purchaseOrders: { select: { totalAmount: true, procurementStatus: true } },
        },
      });
      columns = [
        { key: 'name', label: 'Farmer' },
        { key: 'farmName', label: 'Farm Name' },
        { key: 'contact', label: 'Contact' },
        { key: 'location', label: 'Location' },
        { key: 'verification', label: 'Verification' },
        { key: 'submissions', label: 'Submissions', type: 'number' },
        { key: 'pos', label: 'POs', type: 'number' },
        { key: 'completedPOs', label: 'Completed POs', type: 'number' },
        { key: 'procurementValue', label: 'Procurement Value (INR)', type: 'currency' },
      ];
      rawRows = farmers.map((f) => ({
        name: f.name,
        farmName: f.farmerProfile?.farmName || '—',
        contact: fullPii ? (f.phone || f.email) : maskPhone(f.phone),
        location: [f.farmerProfile?.district, f.farmerProfile?.state].filter(Boolean).join(', ') || '—',
        verification: f.farmerProfile?.verificationStatus || 'PENDING',
        submissions: f.farmerProducts.length,
        pos: f.purchaseOrders.length,
        completedPOs: f.purchaseOrders.filter((p) => p.procurementStatus === 'COMPLETED').length,
        procurementValue: r2(f.purchaseOrders.filter((p) => p.procurementStatus !== 'REJECTED_AFTER_QUALITY_CHECK').reduce((s, p) => s + (p.totalAmount || 0), 0)),
      }));
      summary = {
        totalFarmers: rawRows.length,
        verifiedFarmers: rawRows.filter((r) => r.verification === 'VERIFIED').length,
        totalProcurementValue: r2(rawRows.reduce((s, r) => s + r.procurementValue, 0)),
      };
      chartData = [...rawRows].sort((a, b) => b.procurementValue - a.procurementValue).slice(0, 8).map((r) => ({ name: r.name, value: r.procurementValue }));
      break;
    }

    case 'quotation': {
      const quotes = await prisma.quotation.findMany({
        where: dateWhere('createdAt', start, end),
        include: { user: { select: { name: true, companyName: true } }, items: { select: { id: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'quotationNumber', label: 'Quotation #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'items', label: 'Items', type: 'number' },
        { key: 'currency', label: 'Currency' },
        { key: 'totalAmount', label: 'Value', type: 'currency' },
        { key: 'status', label: 'Status' },
        { key: 'validUntil', label: 'Valid Until' },
      ];
      rawRows = quotes.map((q) => ({
        quotationNumber: q.quotationNumber,
        date: fmtDate(q.createdAt),
        customer: q.user?.companyName || q.user?.name || '—',
        items: q.items.length,
        currency: q.currency,
        totalAmount: r2(q.totalAmount),
        status: q.status,
        validUntil: fmtDate(q.validUntil),
      }));
      const accepted = rawRows.filter((r) => r.status === 'ACCEPTED').length;
      summary = {
        totalQuotations: rawRows.length,
        accepted,
        conversionRate: rawRows.length ? r2((accepted / rawRows.length) * 100) : 0,
        totalValue: r2(rawRows.reduce((s, r) => s + r.totalAmount, 0)),
      };
      const sm = new Map();
      rawRows.forEach((r) => sm.set(r.status, (sm.get(r.status) || 0) + 1));
      chartData = [...sm.entries()].map(([name, value]) => ({ name, value }));
      break;
    }

    case 'order': {
      const orders = await prisma.order.findMany({
        where: { ...dateWhere('createdAt', start, end), ...(filters.orderStatus ? { status: filters.orderStatus } : {}) },
        include: { user: { select: { name: true, companyName: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'country', label: 'Country' },
        { key: 'status', label: 'Status' },
        { key: 'totalAmount', label: 'Total (INR)', type: 'currency' },
        { key: 'preferredDeliveryDate', label: 'Preferred Delivery' },
      ];
      rawRows = orders.map((o) => ({
        orderNumber: o.orderNumber,
        date: fmtDate(o.createdAt),
        customer: o.user?.companyName || o.user?.name || '—',
        country: o.country || '—',
        status: o.status,
        totalAmount: r2(o.totalAmount),
        preferredDeliveryDate: o.preferredDeliveryDate || '—',
      }));
      summary = {
        totalOrders: rawRows.length,
        completed: rawRows.filter((r) => r.status === 'COMPLETED').length,
        cancelled: rawRows.filter((r) => r.status === 'CANCELLED').length,
        totalValue: r2(rawRows.reduce((s, r) => s + r.totalAmount, 0)),
      };
      const sm = new Map();
      rawRows.forEach((r) => sm.set(r.status, (sm.get(r.status) || 0) + 1));
      chartData = [...sm.entries()].map(([name, value]) => ({ name, value }));
      break;
    }

    case 'payment': {
      const payments = await prisma.payment.findMany({
        where: { ...dateWhere('createdAt', start, end), ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}) },
        include: { order: { select: { orderNumber: true, user: { select: { name: true } } } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'customer', label: 'Customer' },
        { key: 'paymentMethod', label: 'Method' },
        { key: 'paymentStatus', label: 'Status' },
        { key: 'transactionId', label: 'Transaction ID' },
        { key: 'amount', label: 'Amount (INR)', type: 'currency' },
      ];
      rawRows = payments.map((p) => ({
        date: fmtDate(p.createdAt),
        orderNumber: p.order?.orderNumber || '—',
        customer: p.order?.user?.name || '—',
        paymentMethod: p.paymentMethod,
        paymentStatus: p.paymentStatus,
        transactionId: p.transactionId || '—',
        amount: r2(p.amount),
      }));
      summary = {
        totalTransactions: rawRows.length,
        collectedAmount: r2(rawRows.filter((r) => ['PAID', 'COMPLETED', 'SUCCESS'].includes(r.paymentStatus)).reduce((s, r) => s + r.amount, 0)),
        failedAmount: r2(rawRows.filter((r) => r.paymentStatus === 'FAILED').reduce((s, r) => s + r.amount, 0)),
        pendingAmount: r2(rawRows.filter((r) => ['PENDING', 'PARTIAL', 'UNPAID'].includes(r.paymentStatus)).reduce((s, r) => s + r.amount, 0)),
      };
      const sm = new Map();
      rawRows.forEach((r) => sm.set(r.paymentStatus, r2((sm.get(r.paymentStatus) || 0) + r.amount)));
      chartData = [...sm.entries()].map(([name, value]) => ({ name, value }));
      break;
    }

    case 'invoice': {
      const invoices = await prisma.invoice.findMany({
        where: { ...dateWhere('invoiceDate', start, end), ...(filters.currency ? { currency: filters.currency } : {}) },
        include: { order: { select: { orderNumber: true } }, user: { select: { name: true } } },
        orderBy: { invoiceDate: 'desc' },
      });
      columns = [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'status', label: 'Invoice Status' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'currency', label: 'Currency' },
        { key: 'grandTotal', label: 'Total', type: 'currency' },
        { key: 'balanceDue', label: 'Balance Due', type: 'currency' },
      ];
      rawRows = invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        orderNumber: i.order?.orderNumber || '—',
        date: fmtDate(i.invoiceDate),
        customer: i.user?.name || '—',
        status: i.status,
        paymentStatus: i.paymentStatus,
        currency: i.currency,
        grandTotal: r2(i.grandTotal),
        balanceDue: r2(i.balanceDue),
      }));
      summary = {
        totalInvoices: rawRows.length,
        totalValue: r2(rawRows.reduce((s, r) => s + r.grandTotal, 0)),
        outstandingBalance: r2(rawRows.reduce((s, r) => s + r.balanceDue, 0)),
      };
      const sm = new Map();
      rawRows.forEach((r) => sm.set(r.status, (sm.get(r.status) || 0) + 1));
      chartData = [...sm.entries()].map(([name, value]) => ({ name, value }));
      break;
    }

    case 'shipment': {
      const shipments = await prisma.shipment.findMany({
        where: { ...dateWhere('createdAt', start, end), ...(filters.shipmentStatus ? { status: filters.shipmentStatus } : {}) },
        include: { order: { select: { orderNumber: true, country: true } }, documents: { select: { id: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'shipmentNumber', label: 'Shipment #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'status', label: 'Status' },
        { key: 'carrier', label: 'Carrier' },
        { key: 'destination', label: 'Destination' },
        { key: 'etd', label: 'ETD' },
        { key: 'eta', label: 'ETA' },
        { key: 'docs', label: 'Docs', type: 'number' },
      ];
      rawRows = shipments.map((s) => ({
        shipmentNumber: s.shipmentNumber,
        orderNumber: s.order?.orderNumber || '—',
        status: s.status,
        carrier: s.carrier || '—',
        destination: s.order?.country || s.portOfDischarge || '—',
        etd: fmtDate(s.etd),
        eta: fmtDate(s.eta),
        docs: s.documents.length,
      }));
      summary = {
        totalShipments: rawRows.length,
        delivered: rawRows.filter((r) => r.status === 'DELIVERED').length,
        inTransit: rawRows.filter((r) => ['SHIPPED', 'IN_TRANSIT', 'ARRIVED'].includes(r.status)).length,
      };
      const sm = new Map();
      rawRows.forEach((r) => sm.set(r.status, (sm.get(r.status) || 0) + 1));
      chartData = [...sm.entries()].map(([name, value]) => ({ name, value }));
      break;
    }

    case 'export': {
      const shipments = await prisma.shipment.findMany({
        where: dateWhere('createdAt', start, end),
        include: { order: { select: { orderNumber: true, country: true, totalAmount: true } }, documents: { select: { type: true } } },
        orderBy: { createdAt: 'desc' },
      });
      columns = [
        { key: 'shipmentNumber', label: 'Shipment #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'destination', label: 'Country / Port' },
        { key: 'incoterms', label: 'Incoterms' },
        { key: 'portOfLoading', label: 'Port of Loading' },
        { key: 'status', label: 'Status' },
        { key: 'orderValue', label: 'Order Value (INR)', type: 'currency' },
        { key: 'docTypes', label: 'Export Documents' },
      ];
      rawRows = shipments.map((s) => ({
        shipmentNumber: s.shipmentNumber,
        orderNumber: s.order?.orderNumber || '—',
        destination: s.order?.country || s.portOfDischarge || '—',
        incoterms: s.incoterms || '—',
        portOfLoading: s.portOfLoading || '—',
        status: s.status,
        orderValue: r2(s.order?.totalAmount || 0),
        docTypes: s.documents.map((d) => d.type).join(', ') || 'None',
      }));
      summary = {
        totalExportShipments: rawRows.length,
        totalExportValue: r2(rawRows.reduce((s, r) => s + r.orderValue, 0)),
        uniqueDestinations: new Set(rawRows.map((r) => r.destination)).size,
      };
      const cm = new Map();
      rawRows.forEach((r) => cm.set(r.destination, r2((cm.get(r.destination) || 0) + r.orderValue)));
      chartData = [...cm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));
      break;
    }

    case 'tax': {
      const invoices = await prisma.invoice.findMany({
        where: { ...dateWhere('invoiceDate', start, end), status: { not: 'CANCELLED' } },
        orderBy: { invoiceDate: 'desc' },
      });
      columns = [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'date', label: 'Date' },
        { key: 'taxTreatment', label: 'Tax Treatment' },
        { key: 'taxableAmount', label: 'Taxable Amount', type: 'currency' },
        { key: 'cgstAmount', label: 'CGST', type: 'currency' },
        { key: 'sgstAmount', label: 'SGST', type: 'currency' },
        { key: 'igstAmount', label: 'IGST', type: 'currency' },
        { key: 'totalTax', label: 'Total Tax', type: 'currency' },
      ];
      rawRows = invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        date: fmtDate(i.invoiceDate),
        taxTreatment: i.taxTreatment || 'DOMESTIC',
        taxableAmount: r2(i.taxableAmount),
        cgstAmount: r2(i.cgstAmount),
        sgstAmount: r2(i.sgstAmount),
        igstAmount: r2(i.igstAmount),
        totalTax: r2(i.totalTax),
      }));
      summary = {
        taxableTotal: r2(rawRows.reduce((s, r) => s + r.taxableAmount, 0)),
        cgstTotal: r2(rawRows.reduce((s, r) => s + r.cgstAmount, 0)),
        sgstTotal: r2(rawRows.reduce((s, r) => s + r.sgstAmount, 0)),
        igstTotal: r2(rawRows.reduce((s, r) => s + r.igstAmount, 0)),
        totalTax: r2(rawRows.reduce((s, r) => s + r.totalTax, 0)),
      };
      chartData = [
        { name: 'CGST', value: summary.cgstTotal },
        { name: 'SGST', value: summary.sgstTotal },
        { name: 'IGST', value: summary.igstTotal },
      ];
      break;
    }

    case 'growth': {
      const [orders, customers, farmers, enquiries] = await Promise.all([
        prisma.order.findMany({ where: { ...dateWhere('createdAt', start, end), status: { not: 'CANCELLED' } }, select: { createdAt: true, totalAmount: true } }),
        prisma.user.findMany({ where: { role: 'CUSTOMER', ...dateWhere('createdAt', start, end) }, select: { createdAt: true } }),
        prisma.user.findMany({ where: { role: 'FARMER', ...dateWhere('createdAt', start, end) }, select: { createdAt: true } }),
        prisma.contactMessage.findMany({ where: dateWhere('createdAt', start, end), select: { createdAt: true } }),
      ]);
      const bm = new Map();
      const ensure = (k) => {
        if (!bm.has(k)) bm.set(k, { period: k, orders: 0, sales: 0, newCustomers: 0, newFarmers: 0, enquiries: 0 });
        return bm.get(k);
      };
      orders.forEach((o) => {
        const e = ensure(bucketKeyForDate(o.createdAt, filters.granularity));
        e.orders += 1;
        e.sales += o.totalAmount || 0;
      });
      customers.forEach((c) => { ensure(bucketKeyForDate(c.createdAt, filters.granularity)).newCustomers += 1; });
      farmers.forEach((f) => { ensure(bucketKeyForDate(f.createdAt, filters.granularity)).newFarmers += 1; });
      enquiries.forEach((m) => { ensure(bucketKeyForDate(m.createdAt, filters.granularity)).enquiries += 1; });

      columns = [
        { key: 'period', label: 'Period' },
        { key: 'orders', label: 'Orders', type: 'number' },
        { key: 'sales', label: 'Sales (INR)', type: 'currency' },
        { key: 'newCustomers', label: 'New Customers', type: 'number' },
        { key: 'newFarmers', label: 'New Farmers', type: 'number' },
        { key: 'enquiries', label: 'Contact Enquiries', type: 'number' },
      ];
      rawRows = [...bm.values()].sort((a, b) => a.period.localeCompare(b.period)).map((e) => ({ ...e, sales: r2(e.sales) }));
      summary = {
        totalSales: r2(rawRows.reduce((s, r) => s + r.sales, 0)),
        totalOrders: rawRows.reduce((s, r) => s + r.orders, 0),
        totalNewCustomers: rawRows.reduce((s, r) => s + r.newCustomers, 0),
        totalEnquiries: rawRows.reduce((s, r) => s + r.enquiries, 0),
      };
      chartData = rawRows.map((r) => ({ name: r.period, value: r.sales }));
      break;
    }

    default:
      break;
  }

  const paginated = applySearchSortPaginate(rawRows, columns, filters, opts.exportAll);

  return {
    reportType,
    title: catalog.title,
    category: catalog.category,
    description: catalog.description,
    period: label,
    generatedAt: new Date().toISOString(),
    columns,
    summary,
    chartData,
    ...paginated,
  };
};

module.exports = { REPORT_CATALOG, generateReport };
