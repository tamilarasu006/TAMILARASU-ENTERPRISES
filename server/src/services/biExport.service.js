/**
 * Secure BI Report Export Service (CSV, real OOXML .xlsx, and vector PDF).
 * - Neutralizes CSV/Excel formula injection (CWE-1236) on all string cells.
 * - Uses existing `pizzip` and `pdfkit` dependencies — ZERO new packages needed.
 */

const PizZip = require('pizzip');
const PDFDocument = require('pdfkit');

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const sanitizeSpreadsheetValue = (val) => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return val;
  const s = String(val);
  return FORMULA_PREFIX.test(s) ? `'${s}` : s;
};

const escapeXml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const colLetters = (index) => {
  let n = index;
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
};

// ── CSV Export (RFC-4180 + Formula-Injection Safe) ───────────────────────────

const generateCSVBuffer = (report) => {
  const escapeCsvCell = (val) => {
    const safe = sanitizeSpreadsheetValue(val);
    const s = String(safe);
    if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    escapeCsvCell(`TAMILARASU ENTERPRISES — ${report.title}`),
    escapeCsvCell(`Period: ${report.period} | Generated: ${report.generatedAt}`),
    '',
    report.columns.map((c) => escapeCsvCell(c.label)).join(','),
  ];

  for (const row of report.rows) {
    lines.push(report.columns.map((c) => escapeCsvCell(row[c.key])).join(','));
  }

  lines.push('');
  lines.push('Summary');
  for (const [k, v] of Object.entries(report.summary || {})) {
    lines.push(`${escapeCsvCell(k)},${escapeCsvCell(v)}`);
  }

  // UTF-8 BOM for proper Excel opening
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
};

// ── Genuine OOXML Excel (.xlsx) Export via PizZip ────────────────────────────

const buildSheetXml = (rows) => {
  const sheetRows = rows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const cellXml = cells
        .map((val, cIdx) => {
          const ref = `${colLetters(cIdx)}${rowNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          const safe = escapeXml(sanitizeSpreadsheetValue(val));
          const styleAttr = rIdx === 0 ? ' s="1"' : '';
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${safe}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cellXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
};

const generateXLSXBuffer = (report) => {
  const zip = new PizZip();

  const summaryRows = [
    ['TAMILARASU ENTERPRISES — BI Report Summary', ''],
    ['Report Title', report.title],
    ['Category', report.category],
    ['Period', report.period],
    ['Total Rows', report.total],
    ['Generated At', report.generatedAt],
    ['', ''],
    ['Metric', 'Value'],
    ...Object.entries(report.summary || {}).map(([k, v]) => [k, v]),
  ];

  const dataRows = [
    report.columns.map((c) => c.label),
    ...report.rows.map((row) =>
      report.columns.map((c) => {
        const val = row[c.key];
        if ((c.type === 'number' || c.type === 'currency') && typeof val === 'number') return val;
        return val ?? '';
      })
    ),
  ];

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);

  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Report Data" sheetId="1" r:id="rId1"/>
    <sheet name="Summary" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`);

  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);

  zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="10"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`);

  zip.file('xl/worksheets/sheet1.xml', buildSheetXml(dataRows));
  zip.file('xl/worksheets/sheet2.xml', buildSheetXml(summaryRows));

  return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
};

// ── Corporate Vector PDF Export via PDFKit ───────────────────────────────────

const streamReportPDF = (report, res, requestedBy) => {
  return new Promise((resolve, reject) => {
    const isLandscape = report.columns.length > 6;
    const doc = new PDFDocument({
      size: 'A4',
      layout: isLandscape ? 'landscape' : 'portrait',
      margin: 36,
      bufferPages: true,
    });

    doc.on('error', reject);
    res.on('finish', resolve);
    doc.pipe(res);

    const pageW = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const leftX = doc.page.margins.left;

    // Header Banner
    doc.rect(leftX, 30, pageW, 56).fill('#0F294A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text('TAMILARASU ENTERPRISES', leftX + 14, 42);
    doc.font('Helvetica').fontSize(9).fillColor('#BFDBFE').text('Enterprise Business Intelligence Report', leftX + 14, 62);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#FFFFFF').text(report.title, leftX + 14, 42, { width: pageW - 28, align: 'right' });
    doc.font('Helvetica').fontSize(8).fillColor('#DBEAFE').text(`Period: ${report.period}`, leftX + 14, 62, { width: pageW - 28, align: 'right' });

    doc.y = 100;
    doc.fillColor('#334155').font('Helvetica').fontSize(8).text(
      `Generated: ${new Date(report.generatedAt).toLocaleString()}   |   Total Records: ${report.total}   |   Requested by: ${requestedBy || 'Authorized Admin'}`,
      leftX,
      doc.y
    );
    doc.moveDown(0.8);

    // Summary Box
    const summaryEntries = Object.entries(report.summary || {});
    if (summaryEntries.length > 0) {
      const boxY = doc.y;
      const colCount = Math.min(4, summaryEntries.length);
      const cellW = pageW / colCount;
      const boxH = Math.ceil(summaryEntries.length / colCount) * 32 + 12;
      doc.roundedRect(leftX, boxY, pageW, boxH, 4).fill('#F1F5F9');

      summaryEntries.forEach(([k, v], idx) => {
        const col = idx % colCount;
        const row = Math.floor(idx / colCount);
        const cx = leftX + col * cellW + 10;
        const cy = boxY + 8 + row * 32;
        doc.fillColor('#64748B').font('Helvetica').fontSize(7).text(k.replace(/([A-Z])/g, ' $1').toUpperCase(), cx, cy, { width: cellW - 16, ellipsis: true });
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10).text(String(v), cx, cy + 10, { width: cellW - 16, ellipsis: true });
      });
      doc.y = boxY + boxH + 14;
    }

    // Table Header
    const colW = pageW / Math.max(1, report.columns.length);
    const drawTableHeader = () => {
      const hy = doc.y;
      doc.rect(leftX, hy, pageW, 20).fill('#1E3A8A');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5);
      report.columns.forEach((c, idx) => {
        doc.text(c.label, leftX + idx * colW + 4, hy + 6, { width: colW - 8, ellipsis: true });
      });
      doc.y = hy + 22;
    };

    drawTableHeader();

    // Limit PDF rows to 500 to prevent excessive memory use
    const maxPdfRows = Math.min(report.rows.length, 500);
    doc.font('Helvetica').fontSize(7);
    for (let i = 0; i < maxPdfRows; i++) {
      if (doc.y > doc.page.height - 60) {
        doc.addPage();
        doc.y = 36;
        drawTableHeader();
        doc.font('Helvetica').fontSize(7);
      }
      const ry = doc.y;
      if (i % 2 === 1) {
        doc.rect(leftX, ry, pageW, 16).fill('#F8FAFC');
      }
      doc.fillColor('#1E293B');
      const row = report.rows[i];
      report.columns.forEach((c, idx) => {
        const val = row[c.key] === null || row[c.key] === undefined ? '—' : String(row[c.key]);
        doc.text(val, leftX + idx * colW + 4, ry + 4, { width: colW - 8, ellipsis: true });
      });
      doc.y = ry + 16;
    }

    if (report.rows.length > maxPdfRows) {
      doc.moveDown(0.5);
      doc.fillColor('#64748B').font('Helvetica-Oblique').fontSize(7.5).text(
        `Showing first ${maxPdfRows} of ${report.rows.length} rows. Download Excel (.xlsx) or CSV for the complete dataset.`,
        leftX
      );
    }

    // Footer Page Numbers
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc.fillColor('#94A3B8').font('Helvetica').fontSize(7).text(
        `Confidential — TAMILARASU ENTERPRISES Master BI   |   Page ${i + 1} of ${range.count}`,
        leftX,
        doc.page.height - 26,
        { width: pageW, align: 'center' }
      );
    }

    doc.end();
  });
};

module.exports = {
  sanitizeSpreadsheetValue,
  generateCSVBuffer,
  generateXLSXBuffer,
  streamReportPDF,
};
