import { useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Info, Search } from 'lucide-react';
import type { AuditReport, NavSection } from '../../types/audit';
import { getScoreTone, ScoreRing } from '../ui/ScoreRing';
import { extractDomainPreview, formatShortDate, PriorityText } from '../ui/StatusText';

interface DashboardViewProps {
  report: AuditReport;
  onRunAudit: (url: string) => void;
  onNavigate: (section: NavSection) => void;
  isAuditing: boolean;
}

function barFill(score: number): string {
  if (score >= 90) return '#4ADE80';
  if (score >= 75) return '#FACC15';
  if (score >= 50) return '#FBBF24';
  return '#F87171';
}

export function DashboardView({ report, onRunAudit, onNavigate, isAuditing }: DashboardViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [validationError, setValidationError] = useState('');
  const domainPreview = extractDomainPreview(urlInput);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned || !extractDomainPreview(cleaned)) {
      setValidationError('Enter a valid HTTP or HTTPS website URL (e.g., https://www.example.com).');
      return;
    }
    setValidationError('');
    onRunAudit(cleaned);
  };

  const overallScoreObj = report.scores.find((s) => s.id === 'overall');
  const otherScores = report.scores.filter((s) => s.id !== 'overall');
  const chartData = report.scores.map((s) => ({
    name: s.shortLabel,
    score: s.score,
    provisional: s.isProvisional,
  }));

  const highCount = report.topIssues.filter((i) => i.priority === 'High').length;
  const passedTech = report.technicalChecks.filter((t) => t.status === 'Passed').length;
  const testedTech = report.technicalChecks.filter((t) => t.status !== 'Not Tested').length;

  return (
    <div className="space-y-8">
      {/* Quick Audit URL Launcher */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 lg:p-8">
        <div className="max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight">
            Analyse Your Website. Improve Your Digital Visibility.
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] text-slate-300 leading-relaxed">
            Get actionable SEO, content, technical SEO, keyword and AI search optimization insights
            with one comprehensive website audit.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="https://www.example.com"
                aria-label="Enter Website URL"
                className="w-full h-11 pl-10 pr-4 bg-[#0B1220] border border-slate-700 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#FACC15] transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={isAuditing}
              className="h-11 px-6 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isAuditing ? 'Running Audit…' : 'Start Free Website Audit'}
            </button>
          </form>

          {validationError && (
            <p className="mt-2 text-xs font-medium text-red-400" role="alert">
              {validationError}
            </p>
          )}
          {domainPreview && !validationError && (
            <p className="mt-2 text-xs text-slate-400">
              Domain ready to audit: <span className="font-mono font-semibold text-slate-100">{domainPreview}</span>
            </p>
          )}
        </div>
      </section>

      {/* Overall Health Score + Metadata Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{report.isDemo ? 'Sample Report' : 'Verified Audit'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{report.domain}</span>
              <span aria-hidden="true">·</span>
              <span>{formatShortDate(report.auditedAt)}</span>
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-50">Website Health Score</h2>
          </div>

          <div className="my-6 flex items-center gap-6">
            <ScoreRing score={report.overallScore} size={132} strokeWidth={11} />
            <div className="space-y-1.5 min-w-0">
              <div className={`text-lg font-bold ${getScoreTone(report.overallScore).text}`}>
                {overallScoreObj?.interpretation}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {report.executiveSummary}
              </p>
              {overallScoreObj?.isProvisional && (
                <p className="text-[11px] text-amber-400 font-medium pt-1">
                  Provisional score — excludes unavailable external data providers.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 grid grid-cols-3 gap-4 text-left">
            <div>
              <div className="text-[11px] text-slate-400">Pages Crawled</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-100">
                {report.crawlCoverage.pagesCrawled}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">High Priority</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-red-400">
                {highCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Tech Checks Passed</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-100">
                {passedTech}/{testedTech}
              </div>
            </div>
          </div>
        </div>

        {/* Score Distribution Chart */}
        <div className="lg:col-span-7 bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-50">Score Distribution</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                90–100 Excellent · 75–89 Good · 50–74 Needs Improvement · 0–49 Poor
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              Export report
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 min-h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#1E293B', opacity: 0.45 }}
                  contentStyle={{
                    backgroundColor: '#0B1220',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#FACC15' }}
                  labelStyle={{ color: '#E2E8F0', fontWeight: 600 }}
                  formatter={(value) => [`${String(value ?? 0)} / 100`, 'Score']}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={barFill(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Individual Score Cards (7 modules) */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-base font-bold text-slate-50">Category Health Breakdown</h2>
          <span className="text-xs text-slate-400">All scores out of 100</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {otherScores.map((item) => {
            const target: NavSection =
              item.id === 'onPage' || item.id === 'performance'
                ? 'seo'
                : item.id === 'technical'
                ? 'technical'
                : item.id === 'content'
                ? 'content'
                : item.id === 'keywords'
                ? 'keywords'
                : 'ai-search';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(target)}
                className="bg-[#0F172A] border border-slate-800 rounded-xl p-4 text-left hover:border-slate-600 transition-colors flex flex-col justify-between"
              >
                <div className="text-xs font-semibold text-slate-300 leading-snug">
                  {item.shortLabel}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className={`text-2xl font-bold font-mono tabular-nums ${getScoreTone(item.score).text}`}>
                    {item.score}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">/100</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {item.interpretation}
                  {item.isProvisional ? ' · Provisional' : ''}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Scoring Methodology Note */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 flex items-start gap-3">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-slate-100">Scoring Methodology:</strong> {report.scoringMethodology}
        </div>
      </section>

      {/* Top 10 Issues to Fix First */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-50">Top 10 Issues to Fix First</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Prioritized by SEO impact, user experience impact, technical severity, and effort
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('technical')}
            className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            Open checklist
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {report.topIssues.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No critical issues detected in the sampled crawl. Continue optimizing content depth and external authority.
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4 w-12">#</th>
                  <th className="py-3 px-4">Issue</th>
                  <th className="py-3 px-4 whitespace-nowrap">Area</th>
                  <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                  <th className="py-3 px-4 whitespace-nowrap">SEO / UX Impact</th>
                  <th className="py-3 px-4 whitespace-nowrap">Effort</th>
                  <th className="py-3 px-4">Recommended Fix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-[13px]">
                {report.topIssues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400">{issue.rank}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100">{issue.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{issue.summary}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">{issue.area}</td>
                    <td className="py-3 px-4">
                      <PriorityText priority={issue.priority} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {issue.seoImpact} / {issue.uxImpact}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {issue.difficulty}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 max-w-xs">{issue.fix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recommended Action Plan */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-50">Immediate Actions</h3>
          <p className="text-xs text-slate-400 mt-0.5">Days 1–7 · High impact, fast fixes</p>
          <ul className="mt-4 space-y-2.5">
            {report.actionPlan.immediate.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-50">Short-Term Improvements</h3>
          <p className="text-xs text-slate-400 mt-0.5">Weeks 2–4 · Structural & schema upgrades</p>
          <ul className="mt-4 space-y-2.5">
            {report.actionPlan.shortTerm.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-50">Long-Term SEO Strategy</h3>
          <p className="text-xs text-slate-400 mt-0.5">Months 2–6 · Authority & AI discovery</p>
          <ul className="mt-4 space-y-2.5">
            {report.actionPlan.longTerm.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
