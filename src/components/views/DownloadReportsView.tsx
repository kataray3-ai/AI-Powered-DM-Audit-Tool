import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import type { AuditReport, PendingDownloadRequest } from '../../types/audit';
import {
  exportFullAuditPdf,
  exportKeywordsCsv,
  exportSeoOnlyPdf,
  exportTechnicalChecklistCsv,
  exportTechnicalChecklistPdf,
} from '../../utils/exporters';
import { formatShortDate } from '../ui/StatusText';

interface DownloadReportsViewProps {
  report: AuditReport;
  fixedMap: Record<string, boolean>;
  onRequestDownload: (request: PendingDownloadRequest) => void;
}

export function DownloadReportsView({
  report,
  fixedMap,
  onRequestDownload,
}: DownloadReportsViewProps) {
  return (
    <div className="space-y-8">
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6">
        <div className="text-xs text-slate-400">
          Export Center · <span className="font-mono text-slate-300">{report.domain}</span> · Audited{' '}
          {formatShortDate(report.auditedAt)}
          {report.isDemo ? ' · Sample Data' : ''}
        </div>
        <h1 className="text-xl font-bold text-slate-50 mt-1">Download Reports</h1>
        <p className="text-xs text-slate-300 mt-1 max-w-2xl">
          Export client-ready PDF audit reports and structured CSV datasets directly in your
          browser. PDF reports include branded cover pages, score charts, priority tables, page
          numbers, website URL, and audit date.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Complete Audit PDF */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-[#FACC15] text-slate-950 flex items-center justify-center">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-slate-50">Complete Audit Report (PDF)</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Includes cover page, executive summary, overall & category scores with distribution
              chart, On-Page SEO, Performance, Content Audit, Keyword Suggestions, Technical SEO
              checklist, AEO/GEO analysis, Competitor comparison (if performed), Top 10 Issues, AI
              recommendations, 30-day roadmap, and scoring methodology.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onRequestDownload({
                label: 'Complete Audit Report (PDF)',
                domain: report.domain,
                execute: () => exportFullAuditPdf(report, fixedMap),
              })
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors self-start whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Full Audit Report
          </button>
        </div>

        {/* SEO Only PDF */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-slate-800 text-[#FACC15] flex items-center justify-center">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-slate-50">SEO & Performance Report (PDF)</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Focused deliverable covering On-Page SEO parameters, priority levels, recommended
              fixes, measured response times, HTML document size, headers, and Core Web Vitals
              availability status.
            </p>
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors self-start whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download SEO Report
          </button>
        </div>

        {/* Technical Checklist CSV / PDF */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-slate-800 text-[#FACC15] flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-slate-50">Technical SEO Checklist</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Includes your current “marked as fixed” progress across Accessibility & Indexing,
              Website Performance, and Structured Data checks. Available in both PDF and CSV.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onRequestDownload({
                  label: 'Technical SEO Checklist (PDF)',
                  domain: report.domain,
                  execute: () => exportTechnicalChecklistPdf(report, fixedMap),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() =>
                onRequestDownload({
                  label: 'Technical SEO Checklist (CSV)',
                  domain: report.domain,
                  execute: () => exportTechnicalChecklistCsv(report, fixedMap),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download CSV
            </button>
          </div>
        </div>

        {/* Keyword Report CSV */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-slate-800 text-[#FACC15] flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-slate-50">Keyword Suggestions Report (CSV)</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Exports all {report.keywords.length} keyword suggestions with category, group, search
              intent, suggested target page, competition level, priority, and data confidence label.
            </p>
          </div>
          <button
            type="button"
            disabled={report.keywords.length === 0}
            onClick={() =>
              onRequestDownload({
                label: 'Keyword Suggestions Report (CSV)',
                domain: report.domain,
                execute: () => exportKeywordsCsv(report),
              })
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors self-start whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Keyword CSV
          </button>
        </div>
      </section>

      {/* 30-Day Roadmap Preview included in PDF */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">
            30-Day SEO Improvement Roadmap (Included in Full PDF)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {report.roadmap30Day.map((wk) => (
            <div key={wk.week} className="p-5 space-y-2">
              <div className="text-xs font-mono font-bold text-[#FACC15]">{wk.week}</div>
              <div className="text-sm font-semibold text-slate-100">{wk.focus}</div>
              <ul className="list-disc list-inside space-y-1 text-xs text-slate-300 leading-relaxed">
                {wk.tasks.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
