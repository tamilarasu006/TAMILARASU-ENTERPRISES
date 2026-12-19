-- Additive Enterprise BI Configuration & Governance Tables + Analytics Indexes
-- Safe to apply with `prisma migrate deploy` — does NOT modify or delete existing business records.

CREATE TABLE IF NOT EXISTS "BIReportConfiguration" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "filtersJson" JSONB,
    "columnsJson" JSONB,
    "createdById" TEXT NOT NULL,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BIReportConfiguration_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BIReportSchedule" (
    "id" TEXT NOT NULL,
    "reportConfigId" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'PDF',
    "recipientsJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BIReportSchedule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BISavedDashboard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "layoutJson" JSONB NOT NULL,
    "filtersJson" JSONB,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BISavedDashboard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BIAlertConfiguration" (
    "id" TEXT NOT NULL,
    "alertKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
    "threshold" DOUBLE PRECISION NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notifyEmail" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BIAlertConfiguration_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BIReportHistory" (
    "id" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "filtersJson" JSONB,
    "generatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BIReportHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BIAlertConfiguration_alertKey_key" ON "BIAlertConfiguration"("alertKey");
CREATE INDEX IF NOT EXISTS "BIReportConfiguration_reportType_idx" ON "BIReportConfiguration"("reportType");
CREATE INDEX IF NOT EXISTS "BIReportHistory_reportType_createdAt_idx" ON "BIReportHistory"("reportType", "createdAt");
CREATE INDEX IF NOT EXISTS "BISavedDashboard_userId_idx" ON "BISavedDashboard"("userId");

-- Analytics Query Performance Indexes on existing operational tables
CREATE INDEX IF NOT EXISTS "Order_createdAt_status_idx" ON "Order"("createdAt", "status");
CREATE INDEX IF NOT EXISTS "Invoice_invoiceDate_paymentStatus_idx" ON "Invoice"("invoiceDate", "paymentStatus");
CREATE INDEX IF NOT EXISTS "Payment_createdAt_paymentStatus_idx" ON "Payment"("createdAt", "paymentStatus");
CREATE INDEX IF NOT EXISTS "Quotation_createdAt_status_idx" ON "Quotation"("createdAt", "status");
CREATE INDEX IF NOT EXISTS "Shipment_createdAt_status_idx" ON "Shipment"("createdAt", "status");
CREATE INDEX IF NOT EXISTS "FarmerProduct_createdAt_status_idx" ON "FarmerProduct"("createdAt", "status");
CREATE INDEX IF NOT EXISTS "PurchaseOrder_createdAt_procurementStatus_idx" ON "PurchaseOrder"("createdAt", "procurementStatus");
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_action_idx" ON "AuditLog"("createdAt", "action");
