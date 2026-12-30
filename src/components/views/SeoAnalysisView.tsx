import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Info } from 'lucide-react';
import type { AuditReport, CheckStatus, PendingDownloadRequest, Priority } from '../../types/audit';
import { getScoreTone, ScoreRing } from '../ui/ScoreRing';
import { ConfidenceText, PriorityText, StatusLabel } from '../ui/StatusText';
import { exportSeoOnlyPdf } from '../../utils/exporters';

interface SeoAnalysisViewProps {
  report: AuditReport;
  onRequestDownload: (request: PendingDownloadRequest) => void;
}

export function SeoAnalysisView({ report, onRequestDownload }: SeoAnalysisViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | CheckStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const onPageScore = report.scores.find((s) => s.id === 'onPage')?.score ?? 0;
  const perfScoreObj = report.scores.find((s) => s.id === 'performance');

  const filtered = report.onPageFactors.filter((f) => {
    if (statusFilter !== 'All' && f.status !== statusFilter) return false;
    if (priorityFilter !== 'All' && f.priority !== priorityFilter) return false;
    return true;
  });

  const seoRecs = report.recommendations.filter(
    (r) => r.category === 'SEO' || r.category === 'Strategy'
  );

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <ScoreRing score={onPageScore} size={96} strokeWidth={8} />
          <div>
            <div className="text-xs text-slate-400">
              On-Page & Performance Audit · <span className="font-mono text-slate-300">{report.domain}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-50 mt-1">SEO Analysis</h1>
            <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
              Evaluates 15 verified on-page SEO parameters and available performance/indexability
              signals. Unconnected third-party metrics (traffic, rankings, backlinks) are never
              estimated or fabricated.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onRequestDownload({
              label: 'SEO & Performance Report (PDF)',
              domain: report.domain,
              execute: () => exportSeoOnlyPdf(report),
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download SEO Report
        </button>
      </section>

      {/* A. On-Page SEO Factors */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-50">A. On-Page SEO Factors</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Showing {filtered.length} of {report.onPageFactors.length} audited factors · click any
              row to expand why it matters and full solution
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0B1220] border border-slate-800 rounded-lg">
              {(['All', 'Failed', 'Warning', 'Passed', 'Not Tested'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
              className="h-8 px-2.5 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-200"
            >
              <option value="All">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Audit Parameter</th>
                <th className="py-3 px-4">Current Website Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                <th className="py-3 px-4">Identified Issue</th>
                <th className="py-3 px-4 w-10" aria-label="Details" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-[13px]">
              {filtered.map((factor) => {
                const isOpen = expandedId === factor.id;
                return (
                  <FragmentRow
                    key={factor.id}
                    isOpen={isOpen}
                    onToggle={() => setExpandedId(isOpen ? null : factor.id)}
                    factor={factor}
                  />
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No on-page factors match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* B. SEO Performance */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-50">B. SEO Performance & Crawlability</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Performance Score:{' '}
              <strong className={`font-mono ${getScoreTone(perfScoreObj?.score ?? 0).text}`}>
                {perfScoreObj?.score ?? 0}/100
              </strong>
              {perfScoreObj?.isProvisional ? ' (Provisional)' : ' (PageSpeed Insights verified)'}
            </p>
          </div>
        </div>

        <div className="px-6 py-3 bg-[#0B1220] border-b border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{report.crawlCoverage.pageSpeedNote}</span>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0F172A] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Performance Factor</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Measured Value</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Source</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {report.performanceMetrics.map((m) => (
                <tr key={m.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-semibold text-slate-100">{m.label}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100 whitespace-nowrap">
                    {m.value}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={m.status} />
                  </td>
                  <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{m.source}</td>
                  <td className="py-3 px-4 text-slate-300">{m.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* AI SEO Recommendations */}
      {seoRecs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-50">Personalized SEO Recommendations</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {seoRecs.map((rec) => (
              <div key={rec.id} className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">
                    {rec.category} · {rec.difficulty} effort · <ConfidenceText confidence={rec.confidence} />
                  </span>
                  <PriorityText priority={rec.priority} />
                </div>
                <h3 className="text-sm font-bold text-slate-50">{rec.issue}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-slate-100">Why it matters:</strong> {rec.whyItMatters}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-slate-100">Solution:</strong> {rec.recommendedSolution}
                </p>
                {rec.stepByStep.length > 0 && (
                  <ol className="list-decimal list-inside text-xs text-slate-400 space-y-1 pt-1">
                    {rec.stepByStep.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                )}
                <p className="text-xs text-emerald-400 pt-1">
                  <strong>Expected benefit:</strong> {rec.expectedBenefit}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function FragmentRow({
  factor,
  isOpen,
  onToggle,
}: {
  factor: AuditReport['onPageFactors'][number];
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr onClick={onToggle} className="hover:bg-slate-800/40 cursor-pointer transition-colors">
        <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
          <div>{factor.parameter}</div>
          <ConfidenceText confidence={factor.confidence} />
        </td>
        <td className="py-3 px-4 text-xs text-slate-300 font-mono max-w-[240px] break-words">
          {factor.currentStatus}
        </td>
        <td className="py-3 px-4">
          <StatusLabel status={factor.status} />
        </td>
        <td className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${getScoreTone(factor.score).text}`}>
          {factor.score}/100
        </td>
        <td className="py-3 px-4">
          <PriorityText priority={factor.priority} />
        </td>
        <td className="py-3 px-4 text-xs text-slate-300 max-w-[280px]">{factor.issue}</td>
        <td className="py-3 px-4 text-slate-400">
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </td>
      </tr>
      {isOpen && (
        <tr className="bg-[#0B1220]">
          <td colSpan={7} className="px-6 py-4 text-xs space-y-2 border-b border-slate-800">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="font-semibold text-slate-100 mb-1">Why it matters</div>
                <p className="text-slate-300 leading-relaxed">{factor.whyItMatters}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-100 mb-1">Recommended solution</div>
                <p className="text-slate-200 leading-relaxed">{factor.recommendedSolution}</p>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
