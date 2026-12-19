import React, { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { FileDown, FileSpreadsheet, FileText, Printer, Search, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { biGet, biDownloadExport } from '../../../services/biApi';
import ChartCard from '../../../components/bi/ChartCard';
import { formatINR, formatLabel } from '../../../components/bi/formatters';

export default function ReportsCenter({ filters }) {
  const [catalog, setCatalog] = useState([]);
  const [selectedType, setSelectedType] = useState('');
  const [report, setReport] = useState(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    biGet('/reports')
      .then((res) => {
        const list = res.data || [];
        setCatalog(list);
        if (list.length > 0 && !selectedType) setSelectedType(list[0].key);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load reports catalog'));
  }, []);

  const fetchReport = async (pg = page) => {
    if (!selectedType) return;
    setLoading(true);
    setError('');
    try {
      const res = await biGet(`/reports/${selectedType}`, {
        ...filters,
        search,
        sortBy,
        sortOrder,
        page: pg,
        limit: 20,
      });
      setReport(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchReport(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType, filters, sortBy, sortOrder]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchReport(1);
  };

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortOrder('desc');
    }
  };

  const handleExport = async (fmt) => {
    if (!selectedType) return;
    setExporting(fmt);
    try {
      await biDownloadExport(selectedType, fmt, { ...filters, search, sortBy, sortOrder });
    } catch (err) {
      setError(err.response?.data?.message || `Failed to export ${fmt.toUpperCase()}`);
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Report Selector Grid */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm print:hidden">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Available Reports ({catalog.length})</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {catalog.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => { setSelectedType(item.key); setSortBy(''); setSearch(''); }}
              className={`text-left p-2.5 rounded-lg border text-xs transition ${
                selectedType === item.key
                  ? 'bg-[#102A43] text-white border-[#102A43] shadow-sm'
                  : 'bg-[#F2F6F3] hover:bg-[#E6F4EE] text-[#263238] border-slate-200'
              }`}
            >
              <div className="font-bold truncate">{item.title}</div>
              <div className={`text-[10px] mt-0.5 ${selectedType === item.key ? 'text-slate-200' : 'text-slate-500'}`}>{item.category}</div>
            </button>
          ))}
        </div>
      </div>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded-lg">{error}</div>}

      {report && (
        <div className="space-y-5">
          {/* Header & Export Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#102A43]">{report.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{report.description} • Period: <strong>{report.period}</strong></p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  onClick={() => handleExport('pdf')}
                  disabled={!!exporting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5" /> {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
                </button>
                <button
                  onClick={() => handleExport('xlsx')}
                  disabled={!!exporting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#16865D] hover:bg-[#116D4B] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> {exporting === 'xlsx' ? 'Exporting...' : 'Excel (.xlsx)'}
                </button>
                <button
                  onClick={() => handleExport('csv')}
                  disabled={!!exporting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#16865D] hover:bg-[#16865D] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" /> {exporting === 'csv' ? 'Exporting...' : 'CSV'}
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-[#263238] text-xs font-semibold rounded-lg hover:bg-[#F2F6F3]"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>
            </div>

            {/* Summary Totals */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              {Object.entries(report.summary || {}).map(([k, v]) => (
                <div key={k} className="bg-[#F2F6F3] rounded-lg border border-slate-200/70 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{formatLabel(k)}</p>
                  <p className="text-sm font-bold text-[#102A43] mt-0.5 break-words">
                    {typeof v === 'number' && /sale|revenue|paid|due|invoiced|value|tax|amount|spend|cost/i.test(k) ? formatINR(v) : String(v)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Chart Preview */}
          {report.chartData?.length > 0 && (
            <ChartCard title={`${report.title} — Visual Summary`} empty={false} heightClass="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#102A43" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* Detailed Table with Search, Sorting & Pagination */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-sm">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search report rows..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-[#16865D]"
                  />
                </div>
                <button type="submit" className="px-3 py-1.5 bg-[#102A43] text-white text-xs font-semibold rounded-lg">Search</button>
              </form>
              <span className="text-xs text-slate-500">Showing {report.rows.length} of {report.total} record(s)</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[680px]">
                <thead className="bg-[#F2F6F3] text-slate-600 uppercase text-[10px]">
                  <tr>
                    {report.columns.map((col) => (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.key)}
                        className="py-2.5 px-3 text-left font-semibold cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      >
                        <span className="inline-flex items-center gap-1">
                          {col.label} <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={report.columns.length} className="py-8 text-center text-slate-400">Loading report...</td></tr>
                  ) : report.rows.length === 0 ? (
                    <tr><td colSpan={report.columns.length} className="py-8 text-center text-slate-400">No records found for this filter criteria.</td></tr>
                  ) : (
                    report.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#F2F6F3]">
                        {report.columns.map((col) => (
                          <td key={col.key} className="py-2 px-3 whitespace-nowrap text-[#263238]">
                            {col.type === 'currency' ? formatINR(row[col.key]) : String(row[col.key] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {report.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs print:hidden">
                <span className="text-slate-500">Page {report.page} of {report.totalPages}</span>
                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => { const np = page - 1; setPage(np); fetchReport(np); }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border rounded-lg disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    disabled={page >= report.totalPages}
                    onClick={() => { const np = page + 1; setPage(np); fetchReport(np); }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border rounded-lg disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
