import React, { useState } from 'react';
import { Shield, Database, Trash2, CheckCircle2, XCircle, History } from 'lucide-react';
import { biPost } from '../../../services/biApi';

export default function BiSettingsView({ data, onReload }) {
  const [msg, setMsg] = useState('');
  const [clearing, setClearing] = useState(false);

  if (!data) return null;

  const handleClearCache = async () => {
    setClearing(true);
    setMsg('');
    try {
      const res = await biPost('/cache/clear');
      setMsg(res.message || 'BI cache cleared.');
      onReload?.();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to clear cache.');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#102A43]">BI Aggregation Cache</h3>
            <Database className="w-4 h-4 text-[#16865D]" />
          </div>
          <p className="text-2xl font-bold text-[#102A43] mt-2">{data.cacheStats?.entries ?? 0} <span className="text-xs font-normal text-slate-500">/ {data.cacheStats?.maxEntries ?? 250} entries</span></p>
          <p className="text-xs text-slate-500 mt-1">TTL: {Math.round((data.cacheStats?.defaultTtlMs || 60000) / 1000)}s</p>
          <button
            onClick={handleClearCache}
            disabled={clearing}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#102A43] hover:bg-[#163452] text-white text-xs font-semibold rounded-lg"
          >
            <Trash2 className="w-3.5 h-3.5" /> {clearing ? 'Clearing...' : 'Clear Cache'}
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#102A43] mb-3">Optional Integrations</h3>
          <div className="space-y-2 text-xs">
            {[
              { label: 'Gemini AI Narrative Polish', active: data.integrations?.geminiAi },
              { label: 'Google Analytics (GA4)', active: data.integrations?.googleAnalytics },
              { label: 'SMTP Email Notifications', active: data.integrations?.emailAlerts },
            ].map((intg) => (
              <div key={intg.label} className="flex items-center justify-between">
                <span className="text-[#263238]">{intg.label}</span>
                {intg.active ? (
                  <span className="inline-flex items-center gap-1 text-[#16865D] font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Configured</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400 font-medium"><XCircle className="w-3.5 h-3.5" /> Not Configured</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#102A43] mb-2">Schema Migration Status</h3>
          {data.migrationRequired ? (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <strong>Pending:</strong> Migration <code>2_add_bi_tables</code> has not been applied yet. Core analytics work normally; apply migration to persist alert rules & export history.
            </div>
          ) : (
            <div className="text-xs text-[#102A43] bg-[#E6F4EE] border border-[#16865D]/35 rounded-lg p-3">
              <strong>Ready:</strong> Optional BI governance tables are available.
            </div>
          )}
        </div>
      </div>

      {msg && <div className="bg-[#E6F4EE] border border-[#D9E2DC] text-[#102A43] text-xs px-4 py-2 rounded-lg">{msg}</div>}

      {/* Role Access Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm overflow-auto">
        <h3 className="text-sm font-bold text-[#102A43] mb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#16865D]" /> Server-Side Role-Based BI Access Matrix
        </h3>
        <table className="w-full text-xs min-w-[640px]">
          <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Role</th>
              <th className="py-2 px-3 text-left">Authorized BI Modules</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Object.entries(data.roleMatrix || {}).map(([role, mods]) => (
              <tr key={role}>
                <td className="py-2 px-3 font-bold text-[#263238] whitespace-nowrap">{role}</td>
                <td className="py-2 px-3">
                  <div className="flex flex-wrap gap-1">
                    {mods.map((m) => (
                      <span key={m} className="px-2 py-0.5 rounded bg-[#E6F4EE] text-[#102A43] text-[10px] font-medium">{m}</span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            <tr>
              <td className="py-2 px-3 font-bold text-rose-700">FARMER / CUSTOMER</td>
              <td className="py-2 px-3 text-rose-700 font-medium">No access (403 Forbidden enforced on all /api/bi/* endpoints)</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Recent BI Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm overflow-auto">
        <h3 className="text-sm font-bold text-[#102A43] mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" /> Recent BI Access & Export Audit Log
        </h3>
        <table className="w-full text-xs min-w-[560px]">
          <thead className="bg-[#F2F6F3] text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Timestamp</th>
              <th className="py-2 px-3 text-left">Action</th>
              <th className="py-2 px-3 text-left">Resource</th>
              <th className="py-2 px-3 text-left">Actor ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data.recentAudits || []).length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-slate-400">No BI audit events recorded yet.</td></tr>
            ) : (
              data.recentAudits.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 px-3 text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="py-2 px-3 font-semibold text-[#263238]">{log.action}</td>
                  <td className="py-2 px-3 text-slate-600">{log.resourceType}{log.resourceId ? ` (${log.resourceId})` : ''}</td>
                  <td className="py-2 px-3 font-mono text-[10px] text-slate-500">{log.actorId?.slice(0, 12) || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
