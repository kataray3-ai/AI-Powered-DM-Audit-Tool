import { useState, type FormEvent } from 'react';
import { AlertCircle, Info, Loader2, Users } from 'lucide-react';
import type { AuditReport, CompetitorSnapshot } from '../../types/audit';

interface CompetitorAnalysisViewProps {
  report: AuditReport;
  onSaveCompetitors: (competitors: CompetitorSnapshot[]) => void;
}

export function CompetitorAnalysisView({
  report,
  onSaveCompetitors,
}: CompetitorAnalysisViewProps) {
  const [urls, setUrls] = useState<[string, string, string]>([
    report.competitors[0]?.url ?? '',
    report.competitors[1]?.url ?? '',
    report.competitors[2]?.url ?? '',
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    const filled = urls.map((u) => u.trim()).filter(Boolean);
    if (filled.length === 0) {
      setError('Enter at least one competitor website URL to compare.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/competitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urls: filled,
          primary: {
            domain: report.domain,
            title: report.extractedContext.title,
            metaDescription: report.extractedContext.metaDescription,
            h1Text: report.extractedContext.h1Text,
            headings: report.extractedContext.sampleHeadings,
            wordCount: report.contentMetrics.wordCount,
            schemaTypes: report.extractedContext.schemaTypes,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to analyze competitor websites.');
      } else if (Array.isArray(data.competitors)) {
        onSaveCompetitors(data.competitors as CompetitorSnapshot[]);
      }
    } catch {
      setError('Network error while analyzing competitor URLs.');
    } finally {
      setIsLoading(false);
    }
  };

  const setUrlAt = (index: 0 | 1 | 2, val: string) => {
    const next: [string, string, string] = [...urls];
    next[index] = val;
    setUrls(next);
    if (error) setError('');
  };

  return (
    <div className="space-y-8">
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <div className="text-xs text-slate-400">
            Optional Comparison · Primary site:{' '}
            <span className="font-mono text-slate-200">{report.domain}</span>
          </div>
          <h1 className="text-xl font-bold text-slate-50 mt-1">Competitor Analysis</h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Enter up to three competitor URLs to crawl and compare verified on-page positioning,
            title tags, meta descriptions, heading structure, word depth, schema markup, and AI
            search readiness signals.
          </p>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {([0, 1, 2] as const).map((idx) => (
              <div key={idx}>
                <label
                  htmlFor={`competitor-url-${idx}`}
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Competitor {idx + 1} URL {idx > 0 ? '(optional)' : ''}
                </label>
                <input
                  id={`competitor-url-${idx}`}
                  type="text"
                  value={urls[idx]}
                  onChange={(e) => setUrlAt(idx, e.target.value)}
                  placeholder="https://www.competitor.com"
                  className="w-full h-10 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100 placeholder:text-slate-500"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="h-10 px-5 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-950 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Crawling Competitors…
              </>
            ) : (
              'Compare Competitors'
            )}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-950/50 border border-red-800/80 flex items-center gap-2 text-xs text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Only data directly collected from crawled pages is compared. Traffic estimates,
            backlinks, domain authority, and ranking positions are never fabricated.
          </span>
        </div>
      </section>

      {report.competitors.length === 0 ? (
        <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-10 text-center">
          <Users className="w-8 h-8 text-slate-600 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-100">No competitors compared yet</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Add up to three competitor website URLs above to generate a verified side-by-side
            comparison of on-page SEO and AI search signals.
          </p>
        </section>
      ) : (
        <>
          {/* Side-by-side Comparison Table */}
          <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800">
              <h2 className="text-base font-bold text-slate-50">Side-by-Side Comparison</h2>
            </div>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Title Tag</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Words</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Headings</th>
                    <th className="py-3 px-4 whitespace-nowrap">Schema Markup</th>
                    <th className="py-3 px-4 whitespace-nowrap">FAQ</th>
                    <th className="py-3 px-4 whitespace-nowrap">OG Tags</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Fetch Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  <tr className="bg-yellow-500/10">
                    <td className="py-3 px-4 font-mono font-bold text-[#FACC15] whitespace-nowrap">
                      {report.domain} (You)
                    </td>
                    <td className="py-3 px-4 text-slate-200 max-w-xs truncate">
                      {report.extractedContext.title || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100">
                      {report.contentMetrics.wordCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100">
                      {report.contentMetrics.headingCount.h1 +
                        report.contentMetrics.headingCount.h2 +
                        report.contentMetrics.headingCount.h3}
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      {report.extractedContext.schemaTypes.join(', ') || 'None'}
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      {report.contentMetrics.hasFaqContent ? 'Yes' : 'No'}
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      {report.onPageFactors.find((f) => f.id === 'op-og')?.status === 'Passed'
                        ? 'Complete'
                        : 'Partial'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {report.crawlCoverage.pages[0]?.responseTimeMs
                        ? `${report.crawlCoverage.pages[0].responseTimeMs} ms`
                        : '—'}
                    </td>
                  </tr>

                  {report.competitors.map((comp) => (
                    <tr key={comp.url} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-100 whitespace-nowrap">
                        {comp.domain}
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                        {comp.crawlSuccess ? comp.title || '—' : comp.error || 'Unavailable'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {comp.crawlSuccess ? comp.wordCount : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {comp.crawlSuccess ? comp.headingCount : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {comp.crawlSuccess ? comp.schemaTypes.join(', ') || 'None' : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {comp.crawlSuccess ? (comp.hasFaq ? 'Yes' : 'No') : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {comp.crawlSuccess ? (comp.hasOgTags ? 'Yes' : 'No') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {comp.crawlSuccess ? `${comp.responseTimeMs} ms` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Individual Competitor Insight Cards */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {report.competitors.map((comp) => (
              <div key={comp.url} className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold font-mono text-slate-100">{comp.domain}</h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate max-w-sm">
                      {comp.crawlSuccess ? comp.h1Text || comp.title : comp.error}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      comp.crawlSuccess ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {comp.crawlSuccess ? 'Crawled' : 'Unavailable'}
                  </span>
                </div>

                {comp.crawlSuccess && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-bold text-slate-100 mb-1">Identified Strengths</div>
                      <ul className="list-disc list-inside space-y-1 text-slate-300">
                        {comp.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-bold text-slate-100 mb-1">Identified Weaknesses</div>
                      <ul className="list-disc list-inside space-y-1 text-slate-300">
                        {comp.weaknesses.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                    {comp.contentOpportunities.length > 0 && (
                      <div>
                        <div className="font-bold text-slate-100 mb-1">Content Opportunities</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          {comp.contentOpportunities.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {comp.keywordOpportunities.length > 0 && (
                      <div>
                        <div className="font-bold text-slate-100 mb-1">Keyword Opportunities</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          {comp.keywordOpportunities.map((k, i) => (
                            <li key={i}>{k}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {comp.recommendations.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 text-xs">
                    <div className="font-bold text-slate-100 mb-1">Recommendations</div>
                    <ul className="list-disc list-inside space-y-1 text-slate-300">
                      {comp.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
