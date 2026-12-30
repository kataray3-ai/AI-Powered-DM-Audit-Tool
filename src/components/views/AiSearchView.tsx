import { useState } from 'react';
import { Check, Copy, Info } from 'lucide-react';
import type { AuditReport } from '../../types/audit';
import { getScoreTone, ScoreRing } from '../ui/ScoreRing';
import { ConfidenceText, StatusLabel } from '../ui/StatusText';

interface AiSearchViewProps {
  report: AuditReport;
}

export function AiSearchView({ report }: AiSearchViewProps) {
  const [copiedSchema, setCopiedSchema] = useState(false);
  const ai = report.aiSearch;

  const handleCopySchema = () => {
    navigator.clipboard?.writeText(ai.suggestedSchemaMarkup).catch(() => {});
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 1600);
  };

  return (
    <div className="space-y-8">
      {/* Dual AEO + GEO Header */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs text-slate-400">
              AEO + GEO Evaluation · <span className="font-mono text-slate-300">{report.domain}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-50 mt-1">AI Search Optimization</h1>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Evaluates whether your website content, structure, and entity metadata are prepared
              to be clearly understood and potentially referenced by Google AI search experiences,
              ChatGPT search, Perplexity, and other generative discovery platforms.
            </p>
          </div>
          <div className="flex items-center gap-8 shrink-0">
            <ScoreRing score={ai.aeoScore} size={96} strokeWidth={8} label="AEO Score" sublabel="Answer Engines" />
            <ScoreRing score={ai.geoScore} size={96} strokeWidth={8} label="GEO Score" sublabel="Generative Engines" />
          </div>
        </div>

        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{ai.readinessSummary}</span>
        </div>

        {/* Platform Readiness Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {ai.platformReadiness.map((item) => (
            <div key={item.platform} className="bg-[#0B1220] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{item.platform}</span>
                <span
                  className={`text-xs font-semibold ${
                    item.readiness === 'Strong'
                      ? 'text-emerald-400'
                      : item.readiness === 'Moderate'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }`}
                >
                  {item.readiness}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* A. AEO Breakdown */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">
            A. Answer Engine Optimization (AEO)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Question-based content, direct answer formatting, FAQs, snippets, and entity clarity
          </p>
        </div>
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Factor</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                <th className="py-3 px-4">Measured Finding</th>
                <th className="py-3 px-4">Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {ai.aeoFactors.map((f) => (
                <tr key={f.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
                    <div>{f.label}</div>
                    <ConfidenceText confidence={f.confidence} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={f.status} />
                  </td>
                  <td className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${getScoreTone(f.score).text}`}>
                    {f.score}/100
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-xs">{f.finding}</td>
                  <td className="py-3 px-4 text-slate-200 max-w-xs">{f.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* B. GEO Breakdown */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">
            B. Generative Engine Optimization (GEO)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Brand entity clarity, author expertise, trust signals, factual citations, and topical
            depth
          </p>
        </div>
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Factor</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                <th className="py-3 px-4">Measured Finding</th>
                <th className="py-3 px-4">Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {ai.geoFactors.map((f) => (
                <tr key={f.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
                    <div>{f.label}</div>
                    <ConfidenceText confidence={f.confidence} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={f.status} />
                  </td>
                  <td className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${getScoreTone(f.score).text}`}>
                    {f.status === 'Not Tested' ? '—' : `${f.score}/100`}
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-xs">{f.finding}</td>
                  <td className="py-3 px-4 text-slate-200 max-w-xs">{f.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Opportunities & Suggested Content/Entities */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-50">Identified Gaps & Priority Actions</h2>
          <ul className="list-disc list-inside space-y-2 text-xs text-slate-300 leading-relaxed">
            {(ai.gaps.length > 0 ? ai.gaps : ai.recommendations).map((g, idx) => (
              <li key={idx}>{g}</li>
            ))}
          </ul>
          <div className="pt-3 border-t border-slate-800">
            <h3 className="text-xs font-bold text-slate-100 mb-2">
              Entity Optimization Opportunities
            </h3>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-400">
              {ai.entityOpportunities.map((e, idx) => (
                <li key={idx}>{e}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-50">Suggested Schema Markup (JSON-LD)</h2>
            <button
              type="button"
              onClick={handleCopySchema}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedSchema ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy JSON-LD
                </>
              )}
            </button>
          </div>
          <pre className="p-4 bg-[#070B14] border border-slate-800 text-slate-200 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed max-h-72">
            {ai.suggestedSchemaMarkup}
          </pre>
        </div>
      </section>

      {/* Suggested FAQ Questions */}
      {ai.suggestedFaqs.length > 0 && (
        <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-50">Suggested FAQ Questions</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Concise Q&A pairs tailored to buyer intent — review and verify facts before
              publishing
            </p>
          </div>
          <div className="divide-y divide-slate-800/80">
            {ai.suggestedFaqs.map((faq, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100">{faq.question}</h3>
                  <span className="text-[11px] text-slate-400">{faq.intent} intent</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
