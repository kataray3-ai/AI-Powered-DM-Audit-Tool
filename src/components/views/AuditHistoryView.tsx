import { useState } from 'react';
import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { AuditReport, FixedChecksMap, PendingDownloadRequest } from '../../types/audit';
import { getScoreTone } from '../ui/ScoreRing';
import { formatShortDate } from '../ui/StatusText';
import { exportFullAuditPdf } from '../../utils/exporters';

interface AuditHistoryViewProps {
  history: AuditReport[];
  activeAuditId: string;
  fixedChecks: FixedChecksMap;
  onSelectAudit: (report: AuditReport) => void;
  onDeleteAudit: (auditId: string) => void;
  onStartNewAudit: () => void;
  onLoadDemo: () => void;
  onRequestDownload: (request: PendingDownloadRequest) => void;
}

export function AuditHistoryView({
  history,
  activeAuditId,
  fixedChecks,
  onSelectAudit,
  onDeleteAudit,
  onStartNewAudit,
  onLoadDemo,
  onRequestDownload,
}: AuditHistoryViewProps) {
  const [search, setSearch] = useState('');

  const filtered = history.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return item.domain.toLowerCase().includes(q) || item.url.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-50">Audit History</h1>
          <p className="text-xs text-slate-300 mt-1">
            Previously analysed websites saved locally in your browser. Reopen any snapshot or
            download its PDF report.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadDemo}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg whitespace-nowrap"
          >
            View Sample Demo
          </button>
          <button
            type="button"
            onClick={onStartNewAudit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Audit
          </button>
        </div>
      </section>

      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search domains…"
            aria-label="Search audit history"
            className="h-9 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100 placeholder:text-slate-500 w-64"
          />
          <span className="text-xs text-slate-400 tabular-nums">
            {filtered.length} saved audit{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <h2 className="text-sm font-bold text-slate-100">No saved audits yet</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Run your first live website audit to build a trackable history of scores and critical
              issues.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Website Domain</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Health Score</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">High Priority</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Pages Crawled</th>
                  <th className="py-3 px-4 whitespace-nowrap">Audit Date</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filtered.map((item) => {
                  const isActive = item.id === activeAuditId;
                  const highIssues = item.topIssues.filter((i) => i.priority === 'High').length;
                  return (
                    <tr
                      key={item.id}
                      className={isActive ? 'bg-yellow-500/10' : 'hover:bg-slate-800/35'}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-100">
                          {item.domain}
                          {isActive && (
                            <span className="ml-2 font-sans text-[11px] font-medium text-[#FACC15]">
                              (active)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-sm">
                          {item.url}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                          getScoreTone(item.overallScore).text
                        }`}
                      >
                        {item.overallScore}/100
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-red-400 font-semibold">
                        {highIssues}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                        {item.crawlCoverage.pagesCrawled}
                      </td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                        {formatShortDate(item.auditedAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectAudit(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRequestDownload({
                                label: 'Complete Audit Report (PDF)',
                                domain: item.domain,
                                execute: () => exportFullAuditPdf(item, fixedChecks[item.id] ?? {}),
                              })
                            }
                            className="p-1.5 text-slate-300 hover:text-white bg-slate-900 border border-slate-700 rounded-md"
                            title="Download PDF report"
                            aria-label={`Download PDF report for ${item.domain}`}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAudit(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-900 border border-slate-700 rounded-md"
                            title="Delete from history"
                            aria-label={`Delete audit for ${item.domain}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
