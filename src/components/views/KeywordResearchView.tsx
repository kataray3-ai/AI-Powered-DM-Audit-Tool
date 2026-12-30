import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpDown, Download, Info, Loader2, Search } from 'lucide-react';
import type {
  AuditReport,
  KeywordCategory,
  KeywordGroup,
  KeywordSuggestion,
  PendingDownloadRequest,
} from '../../types/audit';
import { exportKeywordsCsv } from '../../utils/exporters';
import { PriorityText } from '../ui/StatusText';

interface KeywordResearchViewProps {
  report: AuditReport;
  onAddKeywords: (newKeywords: KeywordSuggestion[]) => void;
  onRequestDownload: (request: PendingDownloadRequest) => void;
}

const CATEGORIES: Array<'All' | KeywordCategory> = [
  'All',
  'Short-tail',
  'Long-tail',
  'Branded',
  'Non-branded',
  'Informational',
  'Navigational',
  'Commercial',
  'Transactional',
  'Local SEO',
];

const GROUPS: Array<'All' | KeywordGroup> = [
  'All',
  'Primary',
  'Secondary',
  'Related',
  'Semantic',
  'Question-based',
  'Local',
  'Long-tail',
];

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

export function KeywordResearchView({
  report,
  onAddKeywords,
  onRequestDownload,
}: KeywordResearchViewProps) {
  const [seedInput, setSeedInput] = useState('');
  const [isExpanding, setIsExpanding] = useState(false);
  const [expandError, setExpandError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | KeywordCategory>('All');
  const [groupFilter, setGroupFilter] = useState<'All' | KeywordGroup>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'priority' | 'keyword' | 'category'>('priority');
  const [sortAsc, setSortAsc] = useState(false);

  const handleExpand = async (e: FormEvent) => {
    e.preventDefault();
    if (!seedInput.trim()) {
      setExpandError('Enter a seed keyword to generate suggestions.');
      return;
    }
    setIsExpanding(true);
    setExpandError('');
    try {
      const res = await fetch('/api/keywords/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seedKeyword: seedInput.trim(),
          domain: report.domain,
          niche: report.niche,
          context: report.businessSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExpandError(data.error || 'Could not generate keyword ideas.');
      } else if (Array.isArray(data.keywords)) {
        onAddKeywords(data.keywords as KeywordSuggestion[]);
        setSeedInput('');
      }
    } catch {
      setExpandError('Network error while generating keyword ideas.');
    } finally {
      setIsExpanding(false);
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.keywords
      .filter((kw) => {
        if (categoryFilter !== 'All' && kw.category !== categoryFilter) return false;
        if (groupFilter !== 'All' && kw.group !== groupFilter) return false;
        if (
          q &&
          !kw.keyword.toLowerCase().includes(q) &&
          !kw.contentOpportunity.toLowerCase().includes(q) &&
          !kw.suggestedTargetPage.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortBy === 'priority') {
          diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        } else if (sortBy === 'keyword') {
          diff = a.keyword.localeCompare(b.keyword);
        } else {
          diff = a.category.localeCompare(b.category);
        }
        return sortAsc ? -diff : diff;
      });
  }, [report.keywords, categoryFilter, groupFilter, searchQuery, sortBy, sortAsc]);

  const toggleSort = (col: 'priority' | 'keyword' | 'category') => {
    if (sortBy === col) setSortAsc(!sortAsc);
    else {
      setSortBy(col);
      setSortAsc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Seed Generator */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400">
              AI Keyword Discovery · <span className="font-mono text-slate-300">{report.domain}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-50 mt-1">Keyword Research</h1>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Discover categorized keyword opportunities based on your website content, niche, and
              custom seed keywords.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onRequestDownload({
                label: 'Keyword Suggestions Report (CSV)',
                domain: report.domain,
                execute: () => exportKeywordsCsv(report, filtered),
              })
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Keywords CSV
          </button>
        </div>

        <form onSubmit={handleExpand} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={seedInput}
              onChange={(e) => {
                setSeedInput(e.target.value);
                if (expandError) setExpandError('');
              }}
              placeholder="Enter a seed keyword (e.g., technical seo checklist)"
              aria-label="Seed keyword"
              className="w-full h-10 pl-10 pr-4 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={isExpanding}
            className="h-10 px-5 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
          >
            {isExpanding ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Generating…
              </>
            ) : (
              'Generate Keyword Ideas'
            )}
          </button>
        </form>
        {expandError && (
          <p role="alert" className="text-xs font-medium text-red-400">
            {expandError}
          </p>
        )}

        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-slate-100">Important Data Notice:</strong> AI-generated keyword
            ideas are labelled as <strong>suggestions</strong>, not verified search volume or
            ranking data. Estimated search volume is shown only when a reliable keyword data
            provider is connected.
          </span>
        </div>
      </section>

      {/* Group Tabs + Filters + Table */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {GROUPS.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  groupFilter === grp
                    ? 'bg-[#FACC15] text-slate-950 font-semibold'
                    : 'bg-[#0B1220] text-slate-300 border border-slate-800 hover:text-white'
                }`}
              >
                {grp === 'All' ? 'All Groups' : grp}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by keyword category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'All' | KeywordCategory)}
                className="h-9 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-200"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All 9 Categories' : c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keywords or target pages…"
                aria-label="Search keyword table"
                className="h-9 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100 placeholder:text-slate-500 w-56"
              />
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              Showing {filtered.length} of {report.keywords.length} suggestions
            </span>
          </div>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('keyword')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Keyword
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Category
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Search Intent</th>
                <th className="py-3 px-4 whitespace-nowrap">Target Page</th>
                <th className="py-3 px-4 whitespace-nowrap">Competition</th>
                <th className="py-3 px-4 whitespace-nowrap">Est. Volume</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('priority')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Priority
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Content Opportunity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {filtered.map((kw) => (
                <tr key={kw.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-100">{kw.keyword}</div>
                    <div className="text-[11px] text-slate-400">
                      {kw.group} · {kw.confidence}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{kw.category}</td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{kw.searchIntent}</td>
                  <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                    {kw.suggestedTargetPage}
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{kw.competitionLevel}</td>
                  <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                    {kw.estimatedSearchVolume}
                  </td>
                  <td className="py-3 px-4">
                    <PriorityText priority={kw.priority} />
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-xs">{kw.contentOpportunity}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                    No keyword suggestions match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
