import React, { useState } from 'react';
import { BellRing, Send, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { biPost, biPut } from '../../../services/biApi';
import { severityBadgeClass } from '../../../components/bi/formatters';

export default function AlertsView({ data, canManageSettings, onReload }) {
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [dispatching, setDispatching] = useState(false);
  const [message, setMessage] = useState('');
  const [savingKey, setSavingKey] = useState('');

  if (!data) return null;

  const filteredAlerts = (data.alerts || []).filter(
    (a) => severityFilter === 'ALL' || a.severity === severityFilter
  );

  const handleDispatch = async () => {
    setDispatching(true);
    setMessage('');
    try {
      const res = await biPost('/alerts/dispatch');
      setMessage(res.message || 'Alert notifications dispatched.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to dispatch notifications.');
    } finally {
      setDispatching(false);
    }
  };

  const handleToggleRule = async (rule) => {
    setSavingKey(rule.key);
    try {
      const res = await biPut('/alerts/rules', {
        alertKey: rule.key,
        threshold: rule.threshold,
        isEnabled: !rule.enabled,
        severity: rule.severity,
      });
      if (res.data?.migrationRequired) {
        setMessage(res.data.message);
      } else {
        setMessage(`Updated rule "${rule.name}".`);
        onReload?.();
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update rule.');
    } finally {
      setSavingKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <BellRing className="w-5 h-5 text-amber-600" />
          <span className="text-sm font-bold text-slate-900">Active Business Alerts ({data.totalTriggered || 0})</span>
          <div className="flex gap-1 ml-2">
            {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'INFO'].map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                  severityFilter === sev ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>
        {canManageSettings && (
          <button
            onClick={handleDispatch}
            disabled={dispatching}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {dispatching ? 'Sending...' : 'Push High/Critical to Notifications'}
          </button>
        )}
      </div>

      {message && (
        <div className="bg-blue-50 border border-blue-200 text-blue-900 text-xs px-4 py-2.5 rounded-lg">{message}</div>
      )}

      {data.migrationRequired && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs px-4 py-2.5 rounded-lg">
          Alert rules are running with default enterprise thresholds. Apply Prisma migration <code>2_add_bi_tables</code> to persist custom threshold overrides in PostgreSQL.
        </div>
      )}

      {filteredAlerts.length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-emerald-900">All monitored indicators look healthy.</p>
          <p className="text-xs text-emerald-700 mt-1">No business alerts match the current filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAlerts.map((alert) => (
            <div key={alert.key} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadgeClass(alert.severity)}`}>
                    {alert.severity}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">{alert.category}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900">{alert.title}</h4>
                <p className="text-xs text-slate-600 mt-1">{alert.detail}</p>
              </div>
              {alert.link && (
                <Link to={alert.link} className="mt-3 text-xs font-semibold text-blue-700 hover:underline">
                  Investigate in BI →
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm overflow-auto">
        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-600" /> Alert Rules Configuration
        </h3>
        <table className="w-full text-xs min-w-[600px]">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="py-2 px-3 text-left">Rule</th>
              <th className="py-2 px-3 text-left">Category</th>
              <th className="py-2 px-3 text-left">Severity</th>
              <th className="py-2 px-3 text-right">Threshold</th>
              <th className="py-2 px-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data.rules || []).map((rule) => (
              <tr key={rule.key}>
                <td className="py-2 px-3 font-medium text-slate-800">{rule.name}</td>
                <td className="py-2 px-3 text-slate-500">{rule.category}</td>
                <td className="py-2 px-3">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadgeClass(rule.severity)}`}>{rule.severity}</span>
                </td>
                <td className="py-2 px-3 text-right font-semibold">{rule.threshold}</td>
                <td className="py-2 px-3 text-center">
                  {canManageSettings ? (
                    <button
                      onClick={() => handleToggleRule(rule)}
                      disabled={savingKey === rule.key}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition ${
                        rule.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {rule.enabled ? 'ENABLED' : 'DISABLED'}
                    </button>
                  ) : (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${rule.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {rule.enabled ? 'ENABLED' : 'DISABLED'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
