import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { AuditReport } from '../../types/audit';
import { extractDomainPreview } from '../ui/StatusText';

interface WebsiteAuditViewProps {
  report: AuditReport;
  isAuditing: boolean;
  auditStage: number;
  auditError: string;
  onRunAudit: (url: string) => void;
  onClearError: () => void;
}

const AUDIT_STEPS = [
  'Validating URL and confirming public DNS access',
  'Fetching homepage HTML and HTTP response headers',
  'Inspecting robots.txt, XML sitemap, and up to 4 internal pages',
  'Scoring on-page SEO, technical health, performance, AEO, and GEO signals',
  'Generating tailored AI insights, content gaps, keywords, and 30-day roadmap',
];

export function WebsiteAuditView({
  report,
  isAuditing,
  auditStage,
  auditError,
  onRunAudit,
  onClearError,
}: WebsiteAuditViewProps) {
  const [urlInput, setUrlInput] = useState(report.isDemo ? '' : report.url);
  const [localError, setLocalError] = useState('');
  const domainPreview = extractDomainPreview(urlInput);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned || !extractDomainPreview(cleaned)) {
      setLocalError('Please enter a valid HTTP or HTTPS website URL (e.g., https://www.example.com).');
      return;
    }
    setLocalError('');
    onClearError();
    onRunAudit(cleaned);
  };

  const cov = report.crawlCoverage;

  return (
    <div className="space-y-8">
      {/* Main URL Input Card */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 sm:p-8 lg:p-10">
        <div className="max-w-3xl">
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-50 tracking-tight leading-tight">
            Analyse Your Website. Improve Your Digital Visibility.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
            Get actionable SEO, content, technical SEO, keyword and AI search optimization insights
            with one comprehensive website audit.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-3">
            <label htmlFor="audit-url-input" className="block text-xs font-semibold text-slate-300">
              Enter Website URL
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="audit-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (localError) setLocalError('');
                    if (auditError) onClearError();
                  }}
                  placeholder="https://www.example.com"
                  className="w-full h-12 pl-10 pr-4 bg-[#0B1220] border border-slate-700 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#FACC15]"
                />
              </div>
              <button
                type="submit"
                disabled={isAuditing}
                className="h-12 px-6 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Auditing…
                  </>
                ) : (
                  'Start Free Website Audit'
                )}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>Example: https://www.example.com · Accepts HTTPS and HTTP URLs</span>
              {domainPreview && (
                <span className="text-slate-300 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Validated domain:{' '}
                  <strong className="font-mono text-white">{domainPreview}</strong>
                </span>
              )}
            </div>
          </form>

          {(localError || auditError) && (
            <div
              role="alert"
              className="mt-5 p-4 rounded-lg bg-red-950/50 border border-red-800/80 flex items-start gap-3 text-sm text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1">
                <div className="font-semibold">Unable to complete audit</div>
                <p className="text-xs mt-1 text-red-300">{localError || auditError}</p>
              </div>
            </div>
          )}

          {/* Informative Loading Progress */}
          {isAuditing && (
            <div className="mt-8 pt-6 border-t border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-slate-100">
                  Auditing {domainPreview || 'website'}…
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  Step {Math.min(auditStage + 1, AUDIT_STEPS.length)} of {AUDIT_STEPS.length}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mb-5">
                <div
                  className="h-full bg-[#FACC15] transition-all duration-500"
                  style={{
                    width: `${Math.min(95, ((auditStage + 1) / AUDIT_STEPS.length) * 95)}%`,
                  }}
                />
              </div>
              <ol className="space-y-2.5">
                {AUDIT_STEPS.map((label, idx) => {
                  const done = idx < auditStage;
                  const current = idx === auditStage;
                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-2.5 text-xs ${
                        done
                          ? 'text-emerald-400 font-medium'
                          : current
                          ? 'text-slate-100 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : current ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#FACC15]" aria-hidden="true" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-700 shrink-0" />
                      )}
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </section>

      {/* Crawl Coverage & Discovered Pages */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-50 flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-400" aria-hidden="true" />
              Crawl Coverage · <span className="font-mono">{cov.domain}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Crawled: {cov.pagesCrawled} · Blocked by robots.txt: {cov.pagesBlocked} · Failed:{' '}
              {cov.pagesFailed} · HTTPS: {cov.httpsEnabled ? 'Active' : 'Missing'} · robots.txt:{' '}
              {cov.robotsTxtFound ? 'Found' : 'Not found'} · XML Sitemap:{' '}
              {cov.sitemapFound ? `${cov.sitemapUrlCount ?? 0} URLs` : 'Not found'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setUrlInput('');
              const el = document.getElementById('audit-url-input');
              el?.focus();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Audit another website
          </button>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Page URL</th>
                <th className="py-3 px-4 whitespace-nowrap">State</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">HTTP</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Words</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Missing ALT</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {cov.pages.map((p) => (
                <tr key={p.url} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-slate-200 max-w-[280px] truncate" title={p.url}>
                    {p.url}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-semibold">
                    <span
                      className={
                        p.crawlState === 'Crawled'
                          ? 'text-emerald-400'
                          : p.crawlState === 'Blocked'
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }
                    >
                      {p.crawlState}
                    </span>
                    {p.reason && <span className="text-slate-400 font-normal"> · {p.reason}</span>}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {p.statusCode ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-[240px] truncate" title={p.title}>
                    {p.title || '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                    {p.wordCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                    {p.missingAltCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                    {p.responseTimeMs > 0 ? `${p.responseTimeMs} ms` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 bg-[#0B1220] border-t border-slate-800 text-[11px] text-slate-400">
          {cov.pageSpeedNote}
        </div>
      </section>
    </div>
  );
}
