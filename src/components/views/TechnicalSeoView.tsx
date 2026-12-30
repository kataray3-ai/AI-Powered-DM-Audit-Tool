import { useState } from 'react';
import { CheckSquare, Download, Square } from 'lucide-react';
import type {
  AuditReport,
  CheckStatus,
  PendingDownloadRequest,
  TechnicalCategory,
} from '../../types/audit';
import { ScoreRing } from '../ui/ScoreRing';
import { PriorityText, StatusLabel } from '../ui/StatusText';
import { exportTechnicalChecklistCsv, exportTechnicalChecklistPdf } from '../../utils/exporters';

interface TechnicalSeoViewProps {
  report: AuditReport;
  fixedMap: Record<string, boolean>;
  onToggleFixed: (checkId: string) => void;
  onRequestDownload: (request: PendingDownloadRequest) => void;
}

const CATEGORIES: Array<'All' | TechnicalCategory> = [
  'All',
  'Accessibility & Indexing',
  'Website Performance',
  'Structured Data',
];

export function TechnicalSeoView({
  report,
  fixedMap,
  onToggleFixed,
  onRequestDownload,
}: TechnicalSeoViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | TechnicalCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | CheckStatus>('All');

  const techScore = report.scores.find((s) => s.id === 'technical')?.score ?? 0;

  const filtered = report.technicalChecks.filter((c) => {
    if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
    if (statusFilter !== 'All' && c.status !== statusFilter) return false;
    return true;
  });

  const actionable = report.technicalChecks.filter(
    (c) => c.status === 'Failed' || c.status === 'Warning'
  );
  const fixedActionableCount = actionable.filter((c) => fixedMap[c.id]).length;
  const fixedPercent =
    actionable.length > 0 ? Math.round((fixedActionableCount / actionable.length) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* Header & Progress */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <ScoreRing score={techScore} size={96} strokeWidth={8} />
          <div>
            <div className="text-xs text-slate-400">
              Interactive Checklist · <span className="font-mono text-slate-300">{report.domain}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-50 mt-1">Technical SEO Checklist</h1>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Track accessibility, indexing, performance, and structured data checks. Mark resolved
              items as fixed to track implementation progress (saved locally in your browser).
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="w-40 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${fixedPercent}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-300">
                {fixedActionableCount}/{actionable.length} issues marked fixed ({fixedPercent}%)
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 self-start lg:self-center">
          <button
            type="button"
            onClick={() =>
              onRequestDownload({
                label: 'Technical SEO Checklist (CSV)',
                domain: report.domain,
                execute: () => exportTechnicalChecklistCsv(report, fixedMap),
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              onRequestDownload({
                label: 'Technical SEO Checklist (PDF)',
                domain: report.domain,
                execute: () => exportTechnicalChecklistPdf(report, fixedMap),
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download PDF Checklist
          </button>
        </div>
      </section>

      {/* Filters */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#FACC15] text-slate-950 font-semibold'
                    : 'bg-[#0B1220] text-slate-300 border border-slate-800 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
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
        </div>

        <div className="divide-y divide-slate-800/80">
          {filtered.map((check) => {
            const isFixed = Boolean(fixedMap[check.id]);
            return (
              <div
                key={check.id}
                className={`px-6 py-4 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors ${
                  isFixed ? 'bg-[#0B1220]/70' : 'hover:bg-slate-800/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleFixed(check.id)}
                  aria-pressed={isFixed}
                  aria-label={`Mark ${check.name} as ${isFixed ? 'unfixed' : 'fixed'}`}
                  className="mt-0.5 text-slate-500 hover:text-slate-200 shrink-0 self-start"
                >
                  {isFixed ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3
                      className={`text-sm font-semibold ${
                        isFixed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {check.name}
                    </h3>
                    <StatusLabel status={check.status} />
                    <PriorityText priority={check.priority} />
                    <span className="text-[11px] text-slate-400">{check.category}</span>
                    {check.measuredValue && (
                      <span className="text-[11px] font-mono text-slate-300">
                        · {check.measuredValue}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{check.explanation}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                    <div>
                      <span className="font-semibold text-slate-200">Impact: </span>
                      <span className="text-slate-400">{check.impact}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-200">Recommended fix: </span>
                      <span className="text-slate-300">{check.recommendedFix}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">
              No technical checks match the selected filters.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
