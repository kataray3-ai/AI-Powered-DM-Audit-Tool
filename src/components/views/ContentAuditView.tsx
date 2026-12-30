import { useState, type FormEvent } from 'react';
import { Check, Copy, Loader2, Sparkles } from 'lucide-react';
import type {
  AuditReport,
  ContentGenType,
  ContentPageType,
  GeneratedContentResult,
} from '../../types/audit';
import { ScoreRing } from '../ui/ScoreRing';

interface ContentAuditViewProps {
  report: AuditReport;
}

const PAGE_TYPES: ContentPageType[] = [
  'Homepage',
  'About Us',
  'Service Pages',
  'Product Pages',
  'Blog Articles',
  'Landing Pages',
  'FAQ Sections',
];

const GEN_TYPES: ContentGenType[] = [
  'SEO title tags',
  'Meta descriptions',
  'H1 headings',
  'Blog topics',
  'Blog outlines',
  'FAQ questions',
  'Landing page content',
  'Service page content',
];

export function ContentAuditView({ report }: ContentAuditViewProps) {
  const [selectedPageType, setSelectedPageType] = useState<ContentPageType>('Homepage');
  const [genType, setGenType] = useState<ContentGenType>('SEO title tags');
  const [targetKeyword, setTargetKeyword] = useState(
    report.keywords[0]?.keyword || report.extractedContext.h1Text || report.domain
  );
  const [tone, setTone] = useState('Clear, authoritative, and conversion-focused');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [genResult, setGenResult] = useState<GeneratedContentResult | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const contentScore = report.scores.find((s) => s.id === 'content')?.score ?? 0;
  const cm = report.contentMetrics;
  const activePageRec = report.contentRecommendations.find((r) => r.pageType === selectedPageType);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetKeyword.trim()) {
      setGenError('Enter a target keyword or topic.');
      return;
    }
    setIsGenerating(true);
    setGenError('');
    try {
      const res = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: genType,
          targetKeyword: targetKeyword.trim(),
          domain: report.domain,
          tone,
          context: `${report.businessSummary}\nTitle: ${report.extractedContext.title}\nH1: ${report.extractedContext.h1Text}\nHeadings: ${report.extractedContext.sampleHeadings.join(', ')}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || 'Could not generate content.');
      } else {
        setGenResult(data as GeneratedContentResult);
      }
    } catch {
      setGenError('Network error while generating content. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  return (
    <div className="space-y-8">
      {/* Header & Readability Metrics */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center gap-6">
          <ScoreRing score={contentScore} size={96} strokeWidth={8} />
          <div className="flex-1 min-w-0">
            <div className="text-xs text-slate-400">
              Content Quality Audit · <span className="font-mono text-slate-300">{report.domain}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-50 mt-1">Content Audit</h1>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed max-w-3xl">
              {report.contentQualitySummary}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <div className="text-[11px] text-slate-400">Word Count</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100">
              {cm.wordCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Readability (Flesch)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100">
              {cm.fleschReadingEase}/100
            </div>
            <div className="text-[11px] text-slate-400">{cm.readabilityLabel}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Headings</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-slate-100 mt-1">
              {cm.headingCount.h1} H1 · {cm.headingCount.h2} H2 · {cm.headingCount.h3} H3
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Avg Sentence</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100">
              {cm.avgWordsPerSentence} <span className="text-xs font-normal text-slate-400">words</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">CTA Signals</div>
            <div className="text-sm font-semibold text-slate-100 mt-1">
              {cm.ctaSignals.length > 0 ? cm.ctaSignals.slice(0, 2).join(', ') : 'None detected'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Trust Signals</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100">
              {cm.trustSignalsFound.length}
            </div>
          </div>
        </div>
      </section>

      {/* Recommendations for 7 Page Types */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">Page-Type Content Recommendations</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tailored gaps, headings, structure, intent, and example rewrites across all 7 key page
            types
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {PAGE_TYPES.map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setSelectedPageType(pt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  selectedPageType === pt
                    ? 'bg-[#FACC15] text-slate-950 font-semibold'
                    : 'bg-[#0B1220] text-slate-300 border border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                {pt}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {!activePageRec ? (
            <div className="text-sm text-slate-300 py-4">
              {report.aiStatus === 'unavailable' || report.aiStatus === 'error'
                ? 'Page-type AI recommendations require the AI analysis service. All measured readability and heading metrics above remain verified from the live crawl.'
                : 'No recommendation generated for this page type yet. Run a live audit to populate page-by-page recommendations.'}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>
                  Target keyword:{' '}
                  <strong className="font-mono text-slate-100">{activePageRec.targetKeyword}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Search intent:{' '}
                  <strong className="text-slate-100">{activePageRec.searchIntent}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-1">
                    Existing Content Observation
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activePageRec.existingObservation}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-1">Identified Content Gap</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activePageRec.contentGap}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-1">Suggested Improvement</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activePageRec.suggestedImprovement}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-1">Recommended Heading</h3>
                  <p className="text-sm font-semibold text-white">
                    “{activePageRec.recommendedHeading}”
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-2">
                    Suggested Content Structure
                  </h3>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300">
                    {activePageRec.suggestedStructure.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-100 mb-2">
                    Example of Improved Content
                  </h3>
                  <p className="text-xs text-slate-200 bg-[#0B1220] border border-slate-800 rounded-lg p-3.5 leading-relaxed">
                    {activePageRec.exampleContent}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* AI-Powered Feature: Generate SEO-Optimized Content */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
              Generate SEO-Optimized Content
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Create tailored title tags, meta descriptions, H1s, outlines, FAQs, and page drafts
              grounded in <span className="font-mono text-slate-300">{report.domain}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label htmlFor="content-gen-type" className="block text-xs font-semibold text-slate-300 mb-1">
              Content Asset
            </label>
            <select
              id="content-gen-type"
              value={genType}
              onChange={(e) => setGenType(e.target.value as ContentGenType)}
              className="w-full h-10 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100"
            >
              {GEN_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <label htmlFor="content-gen-kw" className="block text-xs font-semibold text-slate-300 mb-1">
              Target Keyword or Topic
            </label>
            <input
              id="content-gen-kw"
              type="text"
              value={targetKeyword}
              onChange={(e) => setTargetKeyword(e.target.value)}
              placeholder="e.g., workflow automation software"
              className="w-full h-10 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="content-gen-tone" className="block text-xs font-semibold text-slate-300 mb-1">
              Tone
            </label>
            <input
              id="content-gen-tone"
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full h-10 px-3 text-xs border border-slate-700 rounded-lg bg-[#0B1220] text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full h-10 px-4 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-950 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Generating…
                </>
              ) : (
                'Generate'
              )}
            </button>
          </div>
        </form>

        {genError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-400">
            {genError}
          </p>
        )}

        {genResult && (
          <div className="mt-6 pt-5 border-t border-slate-800 space-y-3">
            <div className="text-xs text-slate-400">
              AI-generated <strong className="text-slate-100">{genResult.type}</strong> for{' '}
              <span className="font-mono text-slate-100">{genResult.targetKeyword}</span> · Review
              and edit for factual accuracy before publishing
            </div>
            <div className="space-y-3">
              {genResult.items.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-[#0B1220] border border-slate-800 rounded-lg p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold text-slate-100">{item.label}</div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {item.content}
                    </p>
                    {item.notes && <p className="text-[11px] text-slate-400">{item.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.content, idx)}
                    className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-700 rounded-md shrink-0"
                    title="Copy text"
                    aria-label="Copy generated content"
                  >
                    {copiedIdx === idx ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
