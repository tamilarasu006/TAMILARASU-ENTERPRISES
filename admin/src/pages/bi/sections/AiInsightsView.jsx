import React, { useState } from 'react';
import { Sparkles, Send, ShieldCheck, AlertTriangle, TrendingUp, Lightbulb, Info } from 'lucide-react';
import { biPost } from '../../../services/biApi';
import { formatINR } from '../../../components/bi/formatters';

const badgeForType = (cls) => {
  if (cls === 'FORECAST') return 'bg-violet-100 text-violet-800 border-violet-200';
  if (cls === 'RECOMMENDATION') return 'bg-[#E6F4EE] text-[#102A43] border-[#16865D]/35';
  return 'bg-[#E6F4EE] text-[#102A43] border-[#D9E2DC]';
};

export default function AiInsightsView({ data, filters }) {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [error, setError] = useState('');

  if (!data) return null;

  const askQuestion = async (qText) => {
    const q = (qText ?? question).trim();
    if (!q) return;
    setAsking(true);
    setError('');
    try {
      const res = await biPost('/ai-insights/ask', { question: q, filters });
      setChatHistory((prev) => [res.data, ...prev]);
      if (!qText) setQuestion('');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process AI query.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Security Notice */}
      <div className="bg-gradient-to-r from-slate-900 via-[#102A43] to-[#16865D]/90 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-slate-200 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" /> AI Business Analyst • {data.meta?.engine}
            </div>
            <h2 className="text-xl font-bold">Executive Intelligence Summary</h2>
            <p className="mt-2 text-sm text-slate-100 leading-relaxed max-w-4xl">
              {data.executiveSummary?.text}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-200/90">
              <span className="px-2 py-0.5 rounded-full bg-white/10">CLASSIFICATION: {data.executiveSummary?.classification}</span>
              <span className="px-2 py-0.5 rounded-full bg-white/10">Period: {data.meta?.dataPeriod}</span>
              <span className="px-2 py-0.5 rounded-full bg-white/10">Role Scope: {data.meta?.authorizedRole}</span>
            </div>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-xl p-3 max-w-xs text-[11px] text-slate-100">
            <div className="flex items-center gap-1.5 font-semibold text-white mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> AI Security Active
            </div>
            <p>{data.meta?.securityNote}</p>
          </div>
        </div>

        {/* Interactive Question Bar */}
        <form
          onSubmit={(e) => { e.preventDefault(); askQuestion(); }}
          className="mt-5 flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about sales, revenue, top customers, delayed orders, farmers, or priorities..."
            className="flex-1 bg-white text-[#102A43] placeholder-slate-400 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-400"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="px-5 py-3 bg-[#16865D] hover:bg-[#16865D] text-white font-bold text-sm rounded-xl inline-flex items-center gap-2 disabled:opacity-50 transition"
          >
            <Send className="w-4 h-4" /> {asking ? 'Analyzing...' : 'Ask'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(data.suggestedQuestions || []).slice(0, 6).map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => askQuestion(sq)}
              disabled={asking}
              className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-100 transition"
            >
              {sq}
            </button>
          ))}
        </div>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>

      {/* Chat Answers */}
      {chatHistory.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#102A43]">Analyst Responses</h3>
          {chatHistory.map((item, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-bold text-slate-600">Q: {item.question}</p>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeForType(item.classification)}`}>
                  {item.classification}
                </span>
              </div>
              <p className="text-sm text-[#263238] leading-relaxed">{item.answer}</p>
              <p className="mt-2 text-[11px] text-slate-500 flex items-center gap-1">
                <Info className="w-3 h-3" /> Period: {item.dataPeriod} • Methodology: {item.methodology}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Forecasts */}
      {data.forecasts?.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-[#102A43] mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-violet-600" /> Statistical Forecasts (OLS Linear Trend)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.forecasts.map((fc) => (
              <div key={fc.metric} className="bg-white border border-violet-200 rounded-xl p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-[#102A43]">{fc.metric}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">FORECAST</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">Trend: <strong>{fc.trend}</strong> • Fit R²: <strong>{fc.confidenceR2}</strong></p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {fc.nextPeriods.map((val, i) => (
                    <div key={i} className="bg-violet-50 rounded-lg p-2.5 text-center">
                      <p className="text-[10px] text-violet-600 font-semibold">Next +{i + 1}</p>
                      <p className="text-sm font-bold text-violet-900 mt-0.5">
                        {fc.metric.includes('Sales') ? formatINR(val) : val}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">{fc.methodology}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Insights, Risks, Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#102A43] flex items-center gap-2">
            <Info className="w-4 h-4 text-[#16865D]" /> Key Facts & Anomalies
          </h3>
          {[...(data.anomalies || []), ...(data.insights || [])].length === 0 ? (
            <p className="text-xs text-slate-400">No historical anomalies or highlights yet.</p>
          ) : (
            [...(data.anomalies || []), ...(data.insights || [])].map((ins, i) => (
              <div key={i} className="p-3 rounded-lg bg-[#E6F4EE]/50 border border-[#D9E2DC] text-xs">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-[#102A43]">{ins.title}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#E6F4EE] text-[#102A43] shrink-0">FACT</span>
                </div>
                <p className="text-slate-600 mt-1">{ins.detail}</p>
                {ins.methodology && <p className="text-[10px] text-slate-400 mt-1">{ins.methodology}</p>}
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#102A43] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" /> Identified Risks
          </h3>
          {(data.risks || []).length === 0 ? (
            <p className="text-xs text-[#16865D]">No high or critical risks triggered right now.</p>
          ) : (
            data.risks.map((r, i) => (
              <div key={i} className="p-3 rounded-lg bg-rose-50/70 border border-rose-200 text-xs">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-rose-900">{r.title}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-200 text-rose-900 shrink-0">{r.severity}</span>
                </div>
                <p className="text-rose-800/80 mt-1">{r.detail}</p>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#102A43] flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-[#16865D]" /> Prioritized Recommendations
          </h3>
          {[...(data.recommendations || []), ...(data.opportunities || [])].length === 0 ? (
            <p className="text-xs text-slate-400">No action items triggered for this period.</p>
          ) : (
            [...(data.recommendations || []), ...(data.opportunities || [])].map((rec, i) => (
              <div key={i} className="p-3 rounded-lg bg-[#E6F4EE]/70 border border-[#16865D]/35 text-xs">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-emerald-950">{rec.title}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-200 text-[#102A43] shrink-0">{rec.priority || 'ACTION'}</span>
                </div>
                <p className="text-[#102A43]/80 mt-1">{rec.detail}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
