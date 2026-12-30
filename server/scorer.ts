import type { CrawlResult } from './crawler.ts';
import type {
  ActionPlan,
  AiSearchAnalysis,
  AiSearchFactor,
  CheckStatus,
  ContentMetrics,
  OnPageFactor,
  PerformanceMetric,
  Priority,
  PriorityIssue,
  ScoreBreakdownItem,
  TechnicalCheck,
} from '../src/types/audit.ts';

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function interpretScore(score: number): 'Excellent' | 'Good' | 'Needs Improvement' | 'Poor' {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 50) return 'Needs Improvement';
  return 'Poor';
}

function averageScore(items: Array<{ score: number; weight?: number }>): number {
  if (items.length === 0) return 0;
  let totalWeight = 0;
  let sum = 0;
  for (const item of items) {
    const w = item.weight ?? 1;
    sum += item.score * w;
    totalWeight += w;
  }
  return totalWeight > 0 ? clamp(sum / totalWeight) : 0;
}

function getFleschReadingEase(words: number, sentences: number, syllables: number): {
  score: number;
  label: string;
} {
  if (words < 20 || sentences < 1) {
    return { score: 0, label: 'Insufficient text to calculate' };
  }
  const raw = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
  const score = clamp(raw);
  if (score >= 70) return { score, label: 'Easy to read' };
  if (score >= 55) return { score, label: 'Fairly clear (standard)' };
  if (score >= 35) return { score, label: 'Moderately dense' };
  return { score, label: 'Complex / academic' };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface DeterministicAuditOutput {
  overallScore: number;
  scores: ScoreBreakdownItem[];
  onPageFactors: OnPageFactor[];
  performanceMetrics: PerformanceMetric[];
  technicalChecks: TechnicalCheck[];
  contentMetrics: ContentMetrics;
  aeoFactors: AiSearchFactor[];
  geoFactors: AiSearchFactor[];
  aeoScore: number;
  geoScore: number;
  topIssues: PriorityIssue[];
  actionPlan: ActionPlan;
  scoringMethodology: string;
}

function extractPrimaryKeywords(title: string, h1: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'our', 'are', 'was',
    'were', 'will', 'can', 'has', 'have', 'about', 'home', 'page', 'welcome', 'best',
    'more', 'into', 'how', 'what', 'why', 'where', 'when', 'who', 'all', 'you', 'not',
  ]);
  const tokens = `${title} ${h1}`
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !stop.has(t));
  return Array.from(new Set(tokens)).slice(0, 4);
}

export function runDeterministicAudit(crawl: CrawlResult): DeterministicAuditOutput {
  const hp = crawl.homepage;
  const parsedUrl = new URL(crawl.finalUrl);
  const pathHasCleanStructure =
    parsedUrl.pathname.length <= 80 &&
    !parsedUrl.search.includes('id=') &&
    !/[A-Z_]{4,}/.test(parsedUrl.pathname);

  const primaryTerms = extractPrimaryKeywords(hp.title, hp.h1Texts[0] ?? '');
  const lowerBody = hp.bodyText.toLowerCase();
  const termHitsInBody = primaryTerms.filter((t) => lowerBody.includes(t)).length;
  const termHitInTitleAndH1 =
    hp.title && hp.h1Texts[0]
      ? primaryTerms.filter(
          (t) => hp.title.toLowerCase().includes(t) && hp.h1Texts[0]!.toLowerCase().includes(t)
        ).length
      : 0;

  // --- On-Page SEO Factors ---
  const titleLen = hp.title.length;
  const titleScore =
    titleLen === 0 ? 10 : titleLen >= 35 && titleLen <= 65 ? 95 : titleLen >= 20 && titleLen <= 75 ? 72 : 45;
  const titleStatus: CheckStatus = titleLen === 0 ? 'Failed' : titleScore >= 85 ? 'Passed' : 'Warning';

  const descLen = hp.metaDescription.length;
  const descScore =
    descLen === 0 ? 10 : descLen >= 110 && descLen <= 165 ? 95 : descLen >= 70 && descLen <= 185 ? 72 : 48;
  const descStatus: CheckStatus = descLen === 0 ? 'Failed' : descScore >= 85 ? 'Passed' : 'Warning';

  const h1Count = hp.h1Texts.length;
  const h1Score = h1Count === 1 ? 95 : h1Count === 0 ? 15 : 58;
  const h1Status: CheckStatus = h1Count === 1 ? 'Passed' : h1Count === 0 ? 'Failed' : 'Warning';

  const hasH2 = hp.h2Texts.length > 0;
  const hasH3 = hp.h3Texts.length > 0;
  const hierarchyScore = hasH2 && hasH3 ? 92 : hasH2 ? 78 : 42;
  const hierarchyStatus: CheckStatus = hasH2 ? (hasH3 ? 'Passed' : 'Warning') : 'Warning';

  const kwUsageScore =
    primaryTerms.length === 0 ? 35 : clamp(45 + (termHitsInBody / primaryTerms.length) * 50);
  const kwPlacementScore =
    primaryTerms.length === 0
      ? 35
      : termHitInTitleAndH1 >= 2
      ? 92
      : termHitInTitleAndH1 === 1
      ? 74
      : 45;

  const missingAltRatio = hp.imageTotal > 0 ? hp.imagesMissingAlt / hp.imageTotal : 0;
  const altScore =
    hp.imageTotal === 0 ? 80 : clamp(100 - missingAltRatio * 85 - (hp.imagesEmptyAlt > 3 ? 10 : 0));
  const altStatus: CheckStatus =
    hp.imageTotal === 0 ? 'Not Tested' : hp.imagesMissingAlt === 0 ? 'Passed' : missingAltRatio > 0.3 ? 'Failed' : 'Warning';

  const modernImgRatio = hp.imageTotal > 0 ? hp.imagesModernFormat / hp.imageTotal : 0;
  const dimImgRatio = hp.imageTotal > 0 ? hp.imagesWithDimensions / hp.imageTotal : 0;
  const imgOptScore =
    hp.imageTotal === 0
      ? 80
      : clamp(45 + modernImgRatio * 25 + dimImgRatio * 20 + (hp.imagesLazyLoaded > 0 ? 10 : 0));

  const internalScore =
    hp.internalLinks.length >= 10 ? 94 : hp.internalLinks.length >= 4 ? 76 : hp.internalLinks.length >= 1 ? 52 : 20;
  const externalScore =
    hp.externalLinks.length >= 2 ? 90 : hp.externalLinks.length === 1 ? 72 : 55;

  const hasOgCore = Boolean(hp.ogTags['og:title'] && hp.ogTags['og:description']);
  const hasOgImage = Boolean(hp.ogTags['og:image']);
  const ogScore = hasOgCore && hasOgImage ? 96 : hasOgCore ? 72 : Object.keys(hp.ogTags).length > 0 ? 50 : 25;

  const canonicalScore = hp.canonical ? 95 : 42;
  const metaRobotsNoindex = /noindex/i.test(hp.metaRobots);
  const robotsScore = metaRobotsNoindex ? 15 : 95;

  const dupTitleScore =
    crawl.pages.filter((p) => p.crawlState === 'Crawled').length < 2
      ? 80
      : crawl.duplicateTitles.length === 0
      ? 96
      : 42;

  const onPageFactors: OnPageFactor[] = [
    {
      id: 'op-title',
      parameter: 'SEO Title Tag',
      currentStatus:
        titleLen === 0 ? 'Missing' : `${titleLen} characters ("${hp.title.slice(0, 60)}${hp.title.length > 60 ? '…' : ''}")`,
      status: titleStatus,
      score: titleScore,
      issue:
        titleLen === 0
          ? 'No <title> tag was found on the homepage.'
          : titleLen < 35
          ? 'Title tag is shorter than recommended (35–65 characters).'
          : titleLen > 65
          ? 'Title tag exceeds typical search result truncation width (~60–65 characters).'
          : 'Title tag length is well within the optimal range.',
      whyItMatters: 'Title tags are the primary clickable headline in search results and a strong relevance signal.',
      recommendedSolution:
        titleLen >= 35 && titleLen <= 65
          ? 'Periodically test title wording to improve click-through rate while preserving your primary keyword.'
          : 'Rewrite the title tag to 50–60 characters placing your primary topic near the front and your brand name at the end.',
      priority: titleLen === 0 ? 'High' : titleScore < 85 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-desc',
      parameter: 'Meta Description',
      currentStatus: descLen === 0 ? 'Missing' : `${descLen} characters`,
      status: descStatus,
      score: descScore,
      issue:
        descLen === 0
          ? 'No meta description tag was found on the homepage.'
          : descLen < 110
          ? 'Meta description is brief and misses room for value propositions.'
          : descLen > 165
          ? 'Meta description may be truncated in search snippets.'
          : 'Meta description length is optimal.',
      whyItMatters: 'Compelling meta descriptions shape how searchers evaluate your listing before clicking.',
      recommendedSolution:
        descLen >= 110 && descLen <= 165
          ? 'Keep descriptions aligned with search intent and verify unique copy on all key internal pages.'
          : 'Write a concise 140–155 character summary stating the audience benefit, core offering, and a clear call to action.',
      priority: descLen === 0 ? 'High' : descScore < 85 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-h1',
      parameter: 'H1 Heading',
      currentStatus:
        h1Count === 0
          ? 'Missing'
          : h1Count === 1
          ? `1 H1 ("${hp.h1Texts[0]!.slice(0, 60)}${hp.h1Texts[0]!.length > 60 ? '…' : ''}")`
          : `${h1Count} H1 tags detected`,
      status: h1Status,
      score: h1Score,
      issue:
        h1Count === 0
          ? 'No H1 heading was detected on the homepage.'
          : h1Count > 1
          ? `Multiple (${h1Count}) H1 headings found, diluting primary topic hierarchy.`
          : 'Single, clear H1 heading detected.',
      whyItMatters: 'A single H1 clarifies the primary subject for search engines, AI parsers, and assistive readers.',
      recommendedSolution:
        h1Count === 1
          ? 'Ensure the H1 clearly names the core value proposition and aligns naturally with the page title.'
          : 'Use exactly one descriptive H1 on each page and demote secondary headlines to H2/H3.',
      priority: h1Count === 0 ? 'High' : h1Count > 1 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-headings',
      parameter: 'H2 & H3 Heading Structure',
      currentStatus: `${hp.h2Texts.length} H2 · ${hp.h3Texts.length} H3`,
      status: hierarchyStatus,
      score: hierarchyScore,
      issue: !hasH2
        ? 'No H2 subheadings detected to structure content sections.'
        : !hasH3
        ? 'H2 tags are present, but H3 subsections are missing for deeper scannability.'
        : 'Logical multi-level heading hierarchy detected.',
      whyItMatters: 'Clear section headings help readers scan and enable featured snippets and AI answer extraction.',
      recommendedSolution:
        'Organize major sections under descriptive H2 headings and break detailed points into H3 headings, including question-style headings where relevant.',
      priority: !hasH2 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-kw-usage',
      parameter: 'Primary Keyword Usage',
      currentStatus:
        primaryTerms.length > 0
          ? `${termHitsInBody}/${primaryTerms.length} core terms echoed in body`
          : 'Insufficient title/H1 terms extracted',
      status: kwUsageScore >= 75 ? 'Passed' : 'Warning',
      score: kwUsageScore,
      issue:
        kwUsageScore >= 75
          ? 'Core title/H1 terms appear consistently throughout the page copy.'
          : 'Body text shows weak alignment with prominent terms from the title tag and H1.',
      whyItMatters: 'Topical consistency across metadata and body copy reinforces relevance without keyword stuffing.',
      recommendedSolution:
        'Incorporate your primary topic and close semantic variations naturally across the intro paragraph and key H2 sections.',
      priority: kwUsageScore < 60 ? 'High' : 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'op-kw-placement',
      parameter: 'Keyword Placement',
      currentStatus:
        termHitInTitleAndH1 > 0
          ? `${termHitInTitleAndH1} shared topic term(s) across title & H1`
          : 'Low alignment between title tag and H1',
      status: kwPlacementScore >= 74 ? 'Passed' : 'Warning',
      score: kwPlacementScore,
      issue:
        kwPlacementScore >= 74
          ? 'Key topic terms appear in both title and H1.'
          : 'Title tag and H1 target noticeably different phrasing.',
      whyItMatters: 'Aligned title and H1 phrasing helps search engines confirm page intent immediately.',
      recommendedSolution:
        'Echo your target keyword phrase naturally inside the title tag, H1 heading, opening 100 words, and meta description.',
      priority: kwPlacementScore < 60 ? 'Medium' : 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'op-url',
      parameter: 'URL Structure',
      currentStatus: pathHasCleanStructure ? `Clean (${parsedUrl.pathname})` : `Needs cleanup (${parsedUrl.pathname})`,
      status: pathHasCleanStructure ? 'Passed' : 'Warning',
      score: pathHasCleanStructure ? 94 : 62,
      issue: pathHasCleanStructure
        ? 'URL path is concise and readable.'
        : 'URL contains long paths, query IDs, or uppercase/underscore patterns.',
      whyItMatters: 'Readable, lowercase, hyphen-separated URLs improve usability and crawl clarity.',
      recommendedSolution: 'Keep URLs short, descriptive, lowercase, and hyphenated, with 301 redirects if changing existing slugs.',
      priority: pathHasCleanStructure ? 'Low' : 'Medium',
      confidence: 'Verified',
    },
    {
      id: 'op-internal',
      parameter: 'Internal Linking',
      currentStatus: `${hp.internalLinks.length} unique internal links (${Math.round(hp.descriptiveAnchorRatio * 100)}% descriptive anchors)`,
      status: internalScore >= 75 ? 'Passed' : 'Warning',
      score: internalScore,
      issue:
        hp.internalLinks.length >= 4
          ? 'Homepage links cleanly to multiple internal destinations.'
          : 'Very few internal links detected from the homepage HTML.',
      whyItMatters: 'Internal links distribute authority and help search engines discover deeper content.',
      recommendedSolution:
        'Link contextually to core services, high-value guides, FAQs, and contact pages using descriptive anchor text.',
      priority: hp.internalLinks.length < 4 ? 'High' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-external',
      parameter: 'External Linking',
      currentStatus: `${hp.externalLinks.length} unique external links`,
      status: externalScore >= 72 ? 'Passed' : 'Warning',
      score: externalScore,
      issue:
        hp.externalLinks.length > 0
          ? 'External outbound links are present.'
          : 'No outbound citations or external profile links detected.',
      whyItMatters: 'Credible outbound references and official profile links support trust and entity verification.',
      recommendedSolution:
        'Reference authoritative sources for factual claims and link official brand social or partner profiles where relevant.',
      priority: 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-alt',
      parameter: 'Image ALT Attributes',
      currentStatus:
        hp.imageTotal === 0
          ? 'No <img> elements found in initial HTML'
          : `${hp.imageTotal - hp.imagesMissingAlt}/${hp.imageTotal} images have alt attributes (${hp.imagesMissingAlt} missing)`,
      status: altStatus,
      score: altScore,
      issue:
        hp.imageTotal === 0
          ? 'No standard image tags detected in server-rendered HTML (images may load via JS or CSS).'
          : hp.imagesMissingAlt > 0
          ? `${hp.imagesMissingAlt} image(s) are missing an alt attribute.`
          : 'All detected images include an alt attribute.',
      whyItMatters: 'ALT text enables accessibility screen readers and helps search engines understand visual context.',
      recommendedSolution:
        'Add concise, descriptive ALT text to meaningful images and use empty alt="" only for purely decorative graphics.',
      priority: hp.imagesMissingAlt > 0 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-img-opt',
      parameter: 'Image Optimization',
      currentStatus:
        hp.imageTotal === 0
          ? 'No <img> elements in initial HTML'
          : `${hp.imagesModernFormat}/${hp.imageTotal} modern format · ${hp.imagesWithDimensions}/${hp.imageTotal} sized · ${hp.imagesLazyLoaded} lazy`,
      status: hp.imageTotal === 0 ? 'Not Tested' : imgOptScore >= 75 ? 'Passed' : 'Warning',
      score: imgOptScore,
      issue:
        hp.imageTotal === 0
          ? 'Cannot measure image optimization without server-rendered image tags.'
          : imgOptScore >= 75
          ? 'Most images include sizing, lazy loading, or modern formats.'
          : 'Some images lack explicit width/height attributes, lazy loading, or modern WebP/AVIF formats.',
      whyItMatters: 'Unoptimized images slow page load and missing dimensions trigger Cumulative Layout Shift (CLS).',
      recommendedSolution: 'Serve compressed WebP/AVIF images, declare width and height attributes, and lazy-load below-the-fold media.',
      priority: imgOptScore < 65 && hp.imageTotal > 0 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-canonical',
      parameter: 'Canonical Tags',
      currentStatus: hp.canonical ? hp.canonical : 'Missing',
      status: hp.canonical ? 'Passed' : 'Warning',
      score: canonicalScore,
      issue: hp.canonical
        ? 'Canonical link element is declared.'
        : 'No rel="canonical" tag found on the homepage.',
      whyItMatters: 'Canonicals consolidate duplicate URL variants (www vs non-www, trailing slashes, UTM parameters).',
      recommendedSolution: 'Add a self-referencing <link rel="canonical" href="..."> on every indexable page.',
      priority: hp.canonical ? 'Low' : 'Medium',
      confidence: 'Verified',
    },
    {
      id: 'op-dup-titles',
      parameter: 'Duplicate Title Tags',
      currentStatus:
        crawl.pages.filter((p) => p.crawlState === 'Crawled').length < 2
          ? 'Single page crawled (insufficient sample)'
          : crawl.duplicateTitles.length === 0
          ? `0 duplicates across ${crawl.pages.filter((p) => p.crawlState === 'Crawled').length} crawled pages`
          : `${crawl.duplicateTitles.length} duplicate title(s) detected`,
      status:
        crawl.pages.filter((p) => p.crawlState === 'Crawled').length < 2
          ? 'Not Tested'
          : crawl.duplicateTitles.length === 0
          ? 'Passed'
          : 'Failed',
      score: dupTitleScore,
      issue:
        crawl.duplicateTitles.length > 0
          ? `Repeated title detected: "${crawl.duplicateTitles[0]}".`
          : crawl.pages.filter((p) => p.crawlState === 'Crawled').length < 2
          ? 'Fewer than two internal pages were crawled, so duplicate title detection is limited.'
          : 'Every crawled page has a unique title tag.',
      whyItMatters: 'Duplicate titles blur topical focus between pages and can reduce click-through rates.',
      recommendedSolution: 'Give every indexable page a unique, topic-specific title tag.',
      priority: crawl.duplicateTitles.length > 0 ? 'High' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-robots',
      parameter: 'Meta Robots Directives',
      currentStatus: hp.metaRobots || 'Default (index, follow implied)',
      status: metaRobotsNoindex ? 'Failed' : 'Passed',
      score: robotsScore,
      issue: metaRobotsNoindex
        ? 'Homepage includes a "noindex" directive, preventing search indexing.'
        : 'No restrictive meta robots directives blocking indexing.',
      whyItMatters: 'An accidental noindex directive removes your homepage from search engine results.',
      recommendedSolution: metaRobotsNoindex
        ? 'Remove noindex from public marketing pages intended to rank in search.'
        : 'Keep indexable pages free of accidental noindex/nofollow directives.',
      priority: metaRobotsNoindex ? 'High' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'op-og',
      parameter: 'Open Graph Metadata',
      currentStatus:
        Object.keys(hp.ogTags).length === 0
          ? 'Missing'
          : `${Object.keys(hp.ogTags).length} OG tags (${hasOgImage ? 'includes og:image' : 'missing og:image'})`,
      status: hasOgCore && hasOgImage ? 'Passed' : 'Warning',
      score: ogScore,
      issue:
        hasOgCore && hasOgImage
          ? 'Core Open Graph metadata is configured for social sharing.'
          : 'Missing essential Open Graph tags (og:title, og:description, or og:image).',
      whyItMatters: 'Complete Open Graph tags control how links preview on LinkedIn, X, Slack, and messaging apps.',
      recommendedSolution: 'Add og:title, og:description, og:url, og:type, and a 1200×630 og:image.',
      priority: ogScore < 50 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
  ];

  // --- Performance Metrics ---
  const ps = crawl.pageSpeed;
  const isCompressed = /gzip|br|zstd|deflate/i.test(hp.headers.contentEncoding);
  const hasCaching = Boolean(hp.headers.cacheControl && !/no-store/i.test(hp.headers.cacheControl));
  const ttfbMs = hp.summary.responseTimeMs;
  const htmlSizeKb = hp.summary.htmlSizeBytes / 1024;

  const performanceProxyScore = clamp(
    (ttfbMs < 600 ? 92 : ttfbMs < 1200 ? 78 : ttfbMs < 2500 ? 58 : 35) * 0.35 +
      (htmlSizeKb < 100 ? 95 : htmlSizeKb < 250 ? 76 : 50) * 0.2 +
      (isCompressed ? 92 : 45) * 0.15 +
      (hasCaching ? 88 : 52) * 0.1 +
      imgOptScore * 0.2
  );

  const performanceScore =
    ps.used && ps.mobilePerformance !== null
      ? clamp(
          ps.desktopPerformance !== null
            ? ps.mobilePerformance * 0.65 + ps.desktopPerformance * 0.35
            : ps.mobilePerformance
        )
      : performanceProxyScore;

  const performanceMetrics: PerformanceMetric[] = [
    {
      id: 'pm-ttfb',
      label: 'Server Response (HTML Fetch)',
      value: `${ttfbMs} ms`,
      status: ttfbMs < 800 ? 'Passed' : ttfbMs < 1800 ? 'Warning' : 'Failed',
      source: 'Measured during crawl',
      detail: 'Time from request initiation to receiving the complete HTML response.',
    },
    {
      id: 'pm-size',
      label: 'HTML Document Size',
      value: formatBytes(hp.summary.htmlSizeBytes),
      status: htmlSizeKb < 150 ? 'Passed' : htmlSizeKb < 350 ? 'Warning' : 'Failed',
      source: 'Measured during crawl',
      detail: 'Uncompressed HTML document bytes downloaded on initial page request.',
    },
    {
      id: 'pm-mobile-psi',
      label: 'Mobile Performance (Lighthouse)',
      value: ps.mobilePerformance !== null ? `${ps.mobilePerformance}/100` : 'Not Tested',
      status:
        ps.mobilePerformance === null
          ? 'Not Tested'
          : ps.mobilePerformance >= 90
          ? 'Passed'
          : ps.mobilePerformance >= 50
          ? 'Warning'
          : 'Failed',
      source: ps.used ? 'Google PageSpeed Insights API' : 'PageSpeed API not configured',
      detail: ps.used
        ? 'Verified mobile Lighthouse performance score.'
        : 'Configure PAGESPEED_API_KEY on the server to collect verified Lighthouse scores.',
    },
    {
      id: 'pm-desktop-psi',
      label: 'Desktop Performance (Lighthouse)',
      value: ps.desktopPerformance !== null ? `${ps.desktopPerformance}/100` : 'Not Tested',
      status:
        ps.desktopPerformance === null
          ? 'Not Tested'
          : ps.desktopPerformance >= 90
          ? 'Passed'
          : ps.desktopPerformance >= 50
          ? 'Warning'
          : 'Failed',
      source: ps.used ? 'Google PageSpeed Insights API' : 'PageSpeed API not configured',
      detail: ps.used
        ? 'Verified desktop Lighthouse performance score.'
        : 'Unavailable without Google PageSpeed Insights API.',
    },
    {
      id: 'pm-lcp',
      label: 'Largest Contentful Paint (LCP)',
      value: ps.lcpMs !== null ? `${(ps.lcpMs / 1000).toFixed(2)} s` : 'Not Tested',
      status:
        ps.lcpMs === null ? 'Not Tested' : ps.lcpMs <= 2500 ? 'Passed' : ps.lcpMs <= 4000 ? 'Warning' : 'Failed',
      source: ps.used ? 'Google PageSpeed Insights API' : 'Requires PageSpeed Insights API',
      detail: 'Target ≤ 2.5s for good loading experience.',
    },
    {
      id: 'pm-inp',
      label: 'Interaction to Next Paint (INP)',
      value: ps.inpMs !== null ? `${Math.round(ps.inpMs)} ms` : 'Not Tested',
      status:
        ps.inpMs === null ? 'Not Tested' : ps.inpMs <= 200 ? 'Passed' : ps.inpMs <= 500 ? 'Warning' : 'Failed',
      source: ps.used ? 'Google PageSpeed Insights API' : 'Requires PageSpeed Insights API',
      detail: 'Target ≤ 200ms for responsive interactivity.',
    },
    {
      id: 'pm-cls',
      label: 'Cumulative Layout Shift (CLS)',
      value: ps.cls !== null ? ps.cls.toFixed(3) : 'Not Tested',
      status:
        ps.cls === null ? 'Not Tested' : ps.cls <= 0.1 ? 'Passed' : ps.cls <= 0.25 ? 'Warning' : 'Failed',
      source: ps.used ? 'Google PageSpeed Insights API' : 'Requires PageSpeed Insights API',
      detail: 'Target ≤ 0.10 for visual stability.',
    },
    {
      id: 'pm-compression',
      label: 'Text Compression Header',
      value: hp.headers.contentEncoding || 'None detected',
      status: isCompressed ? 'Passed' : 'Warning',
      source: 'HTTP response headers',
      detail: 'Gzip or Brotli reduces HTML/CSS/JS transfer sizes dramatically.',
    },
    {
      id: 'pm-caching',
      label: 'Browser Caching Indicator',
      value: hp.headers.cacheControl ? hp.headers.cacheControl.slice(0, 48) : 'Not set',
      status: hasCaching ? 'Passed' : 'Warning',
      source: 'HTTP response headers',
      detail: 'Explicit Cache-Control headers speed up repeat visits.',
    },
    {
      id: 'pm-assets',
      label: 'Render Assets (Scripts / Stylesheets)',
      value: `${hp.scriptCount} JS · ${hp.stylesheetCount} CSS`,
      status: hp.scriptCount <= 12 && hp.stylesheetCount <= 6 ? 'Passed' : 'Warning',
      source: 'HTML <head> & <body> inspection',
      detail: 'Fewer blocking external scripts and stylesheets improve initial paint.',
    },
  ];

  // --- Technical SEO Checklist ---
  const hasOrgSchema = hp.schemaTypes.some((t) => /organization/i.test(t));
  const hasLocalSchema = hp.schemaTypes.some((t) => /localbusiness/i.test(t));
  const hasProductSchema = hp.schemaTypes.some((t) => /product/i.test(t));
  const hasArticleSchema = hp.schemaTypes.some((t) => /article|blogposting|newsarticle/i.test(t));
  const hasBreadcrumbSchema = hp.schemaTypes.some((t) => /breadcrumblist/i.test(t));
  const hasFaqSchema = hp.schemaTypes.some((t) => /faqpage/i.test(t));
  const hasAnySchema = hp.schemaTypes.length > 0 || hp.hasMicrodata;

  const technicalChecks: TechnicalCheck[] = [
    // Accessibility & Indexing
    {
      id: 'tech-https',
      category: 'Accessibility & Indexing',
      name: 'HTTPS Implementation',
      status: crawl.httpsEnabled ? 'Passed' : 'Failed',
      explanation: crawl.httpsEnabled
        ? 'The website serves over encrypted HTTPS.'
        : 'The audited URL responded over unencrypted HTTP.',
      impact: 'HTTPS protects user privacy and is a confirmed ranking signal.',
      recommendedFix: crawl.httpsEnabled
        ? 'Ensure HTTP requests redirect permanently (301) to HTTPS and consider enabling HSTS.'
        : 'Install a TLS certificate and enforce HTTPS redirects across all pages.',
      priority: crawl.httpsEnabled ? 'Low' : 'High',
      confidence: 'Verified',
      measuredValue: crawl.httpsEnabled ? 'HTTPS active' : 'HTTP only',
    },
    {
      id: 'tech-robots',
      category: 'Accessibility & Indexing',
      name: 'Robots.txt Availability',
      status: crawl.robotsTxtFound ? 'Passed' : 'Warning',
      explanation: crawl.robotsTxtFound
        ? `robots.txt found (${crawl.robotsTxtDisallowPaths.length} disallow rule(s) under User-agent: *).`
        : 'No robots.txt file was found at the root domain.',
      impact: 'robots.txt guides search engine and AI crawler access and points to your sitemap.',
      recommendedFix: crawl.robotsTxtFound
        ? 'Verify critical CSS/JS and marketing pages are not inadvertently disallowed.'
        : 'Create a clean /robots.txt file allowing public pages and referencing your XML sitemap.',
      priority: crawl.robotsTxtFound ? 'Low' : 'Medium',
      confidence: 'Verified',
      measuredValue: crawl.robotsTxtFound ? '200 OK' : 'Not found',
    },
    {
      id: 'tech-sitemap',
      category: 'Accessibility & Indexing',
      name: 'XML Sitemap Availability',
      status: crawl.sitemapFound ? 'Passed' : 'Warning',
      explanation: crawl.sitemapFound
        ? `XML sitemap detected with approximately ${crawl.sitemapUrlCount ?? 0} URL entries.`
        : 'No valid XML sitemap was discovered at robots.txt references or /sitemap.xml.',
      impact: 'Sitemaps help search engines discover and prioritize new or updated pages quickly.',
      recommendedFix: crawl.sitemapFound
        ? 'Ensure only canonical, 200-OK, indexable URLs are listed in the sitemap.'
        : 'Generate an XML sitemap listing all indexable URLs and declare it inside robots.txt.',
      priority: crawl.sitemapFound ? 'Low' : 'Medium',
      confidence: 'Verified',
      measuredValue: crawl.sitemapFound ? `${crawl.sitemapUrlCount ?? 0} URLs` : 'Not found',
    },
    {
      id: 'tech-meta-robots',
      category: 'Accessibility & Indexing',
      name: 'Meta Robots Tags',
      status: metaRobotsNoindex ? 'Failed' : 'Passed',
      explanation: metaRobotsNoindex
        ? `Homepage meta robots contains "${hp.metaRobots}".`
        : 'Homepage allows indexing by search crawlers.',
      impact: 'Accidental noindex blocks organic search visibility entirely.',
      recommendedFix: metaRobotsNoindex
        ? 'Remove "noindex" from pages meant to appear in search results.'
        : 'Audit staging/production templates to ensure noindex stays off live pages.',
      priority: metaRobotsNoindex ? 'High' : 'Low',
      confidence: 'Verified',
      measuredValue: hp.metaRobots || 'index, follow (default)',
    },
    {
      id: 'tech-canonical',
      category: 'Accessibility & Indexing',
      name: 'Canonical URLs',
      status: hp.canonical ? 'Passed' : 'Warning',
      explanation: hp.canonical
        ? `Canonical declared: ${hp.canonical}`
        : 'Homepage does not declare a canonical link tag.',
      impact: 'Prevents duplicate content dilution across query parameters and URL variants.',
      recommendedFix: 'Include a self-referencing canonical URL on every indexable page.',
      priority: hp.canonical ? 'Low' : 'Medium',
      confidence: 'Verified',
      measuredValue: hp.canonical ? 'Present' : 'Missing',
    },
    {
      id: 'tech-indexability',
      category: 'Accessibility & Indexing',
      name: 'Indexability Signals',
      status: !metaRobotsNoindex && hp.summary.statusCode === 200 && !crawl.robotsTxtDisallowPaths.includes('/') ? 'Passed' : 'Failed',
      explanation:
        crawl.robotsTxtDisallowPaths.includes('/')
          ? 'robots.txt contains Disallow: /, blocking crawlers from the entire site.'
          : metaRobotsNoindex
          ? 'Meta robots blocks indexing.'
          : 'Homepage returns HTTP 200 and permits crawling and indexing.',
      impact: 'Fundamental prerequisite for appearing in organic search and AI retrieval.',
      recommendedFix: 'Ensure HTTP 200 status, no blanket Disallow rules, and no accidental noindex directives.',
      priority: 'High',
      confidence: 'Verified',
      measuredValue: `HTTP ${hp.summary.statusCode ?? 'N/A'}`,
    },
    {
      id: 'tech-broken-links',
      category: 'Accessibility & Indexing',
      name: 'Broken Links (Sampled)',
      status: crawl.brokenLinks.length === 0 ? 'Passed' : 'Failed',
      explanation:
        crawl.brokenLinks.length === 0
          ? 'No broken links detected across the sampled internal and external links.'
          : `${crawl.brokenLinks.length} sampled link(s) returned 4xx/5xx error statuses.`,
      impact: 'Broken links frustrate users and waste crawl budget.',
      recommendedFix:
        crawl.brokenLinks.length === 0
          ? 'Run periodic full-site link checks as new pages and outbound citations are added.'
          : 'Update or remove broken href targets, or set up 301 redirects for moved internal URLs.',
      priority: crawl.brokenLinks.length > 0 ? 'High' : 'Low',
      confidence: 'Verified',
      measuredValue: `${crawl.brokenLinks.length} broken found`,
    },
    {
      id: 'tech-redirects',
      category: 'Accessibility & Indexing',
      name: 'Redirect Chains',
      status:
        crawl.redirectedLinks.some((r) => r.hops >= 2)
          ? 'Warning'
          : crawl.redirectedLinks.length > 0
          ? 'Passed'
          : 'Passed',
      explanation:
        crawl.redirectedLinks.length === 0
          ? 'No multi-hop redirect chains detected during crawl.'
          : `Detected ${crawl.redirectedLinks.length} redirect(s), max ${Math.max(...crawl.redirectedLinks.map((r) => r.hops))} hop(s).`,
      impact: 'Long redirect chains add latency and weaken link equity transfer.',
      recommendedFix: 'Point links directly to final canonical URLs using single-hop 301 redirects.',
      priority: crawl.redirectedLinks.some((r) => r.hops >= 2) ? 'Medium' : 'Low',
      confidence: 'Verified',
      measuredValue: `${crawl.redirectedLinks.length} observed`,
    },
    {
      id: 'tech-404',
      category: 'Accessibility & Indexing',
      name: '404 Error Handling',
      status: crawl.pages.some((p) => p.statusCode === 404) ? 'Warning' : 'Not Tested',
      explanation: crawl.pages.some((p) => p.statusCode === 404)
        ? 'At least one crawled internal link returned HTTP 404.'
        : 'No 404 errors encountered on crawled links; dedicated random-URL 404 check not executed.',
      impact: 'Proper 404 responses prevent soft-404 indexing problems and guide lost visitors back.',
      recommendedFix: 'Serve a helpful custom 404 page with navigation links and genuine HTTP 404 status code.',
      priority: 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'tech-url-structure',
      category: 'Accessibility & Indexing',
      name: 'URL Structure & Hygiene',
      status: pathHasCleanStructure ? 'Passed' : 'Warning',
      explanation: pathHasCleanStructure
        ? 'Audited URLs follow readable, clean path conventions.'
        : 'URL structure shows overly long or parameter-heavy patterns.',
      impact: 'Clean URLs help users and search engines understand site hierarchy.',
      recommendedFix: 'Standardize on lowercase hyphenated slugs without unnecessary session/tracking parameters.',
      priority: 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-internal-linking',
      category: 'Accessibility & Indexing',
      name: 'Internal Linking & Viewport',
      status: hp.internalLinks.length >= 4 && Boolean(hp.viewport) ? 'Passed' : 'Warning',
      explanation: `Found ${hp.internalLinks.length} unique internal link(s). Mobile viewport meta tag is ${hp.viewport ? 'present' : 'missing'}.`,
      impact: 'Strong internal linking aids discovery; viewport config is essential for mobile usability.',
      recommendedFix: 'Link core pages from primary nav and body copy, and keep <meta name="viewport" content="width=device-width, initial-scale=1">.',
      priority: !hp.viewport ? 'High' : hp.internalLinks.length < 4 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-crawl-depth',
      category: 'Accessibility & Indexing',
      name: 'Crawl Depth (Sampled)',
      status: 'Not Tested',
      explanation: 'Full-site crawl depth requires crawling beyond the 5-page MVP sample limit.',
      impact: 'Key revenue pages should sit within 3 clicks of the homepage.',
      recommendedFix: 'Verify all high-priority service/product pages are reachable within 3 clicks via main navigation.',
      priority: 'Low',
      confidence: 'Unavailable',
    },
    // Website Performance
    {
      id: 'tech-lcp',
      category: 'Website Performance',
      name: 'Largest Contentful Paint (LCP)',
      status: ps.lcpMs === null ? 'Not Tested' : ps.lcpMs <= 2500 ? 'Passed' : ps.lcpMs <= 4000 ? 'Warning' : 'Failed',
      explanation: ps.used && ps.lcpMs !== null
        ? `Measured LCP: ${(ps.lcpMs / 1000).toFixed(2)} seconds (target ≤ 2.5s).`
        : 'Not tested because Google PageSpeed Insights API is not configured.',
      impact: 'Measures perceived loading speed for the main above-the-fold content.',
      recommendedFix: 'Preload hero image/font assets, optimize server TTFB, and remove render-blocking CSS/JS.',
      priority: ps.lcpMs !== null && ps.lcpMs > 2500 ? 'High' : 'Medium',
      confidence: ps.used && ps.lcpMs !== null ? 'Verified' : 'Unavailable',
      measuredValue: ps.lcpMs !== null ? `${(ps.lcpMs / 1000).toFixed(2)} s` : 'Not Tested',
    },
    {
      id: 'tech-inp',
      category: 'Website Performance',
      name: 'Interaction to Next Paint (INP)',
      status: ps.inpMs === null ? 'Not Tested' : ps.inpMs <= 200 ? 'Passed' : ps.inpMs <= 500 ? 'Warning' : 'Failed',
      explanation: ps.used && ps.inpMs !== null
        ? `Measured INP proxy: ${Math.round(ps.inpMs)} ms (target ≤ 200ms).`
        : 'Not tested because Google PageSpeed Insights API is not configured.',
      impact: 'Reflects how quickly the page responds to clicks, taps, and keyboard input.',
      recommendedFix: 'Break up long JavaScript tasks, defer non-critical third-party scripts, and minimize hydration cost.',
      priority: ps.inpMs !== null && ps.inpMs > 200 ? 'High' : 'Medium',
      confidence: ps.used && ps.inpMs !== null ? 'Verified' : 'Unavailable',
      measuredValue: ps.inpMs !== null ? `${Math.round(ps.inpMs)} ms` : 'Not Tested',
    },
    {
      id: 'tech-cls',
      category: 'Website Performance',
      name: 'Cumulative Layout Shift (CLS)',
      status: ps.cls === null ? 'Not Tested' : ps.cls <= 0.1 ? 'Passed' : ps.cls <= 0.25 ? 'Warning' : 'Failed',
      explanation: ps.used && ps.cls !== null
        ? `Measured CLS: ${ps.cls.toFixed(3)} (target ≤ 0.10).`
        : 'Not tested because Google PageSpeed Insights API is not configured.',
      impact: 'Unexpected layout shifts degrade usability and Core Web Vitals.',
      recommendedFix: 'Set explicit width/height on images/embeds and reserve space for dynamic banners and fonts.',
      priority: ps.cls !== null && ps.cls > 0.1 ? 'Medium' : 'Low',
      confidence: ps.used && ps.cls !== null ? 'Verified' : 'Unavailable',
      measuredValue: ps.cls !== null ? ps.cls.toFixed(3) : 'Not Tested',
    },
    {
      id: 'tech-mobile-perf',
      category: 'Website Performance',
      name: 'Mobile Performance',
      status: ps.mobilePerformance === null ? 'Not Tested' : ps.mobilePerformance >= 90 ? 'Passed' : ps.mobilePerformance >= 50 ? 'Warning' : 'Failed',
      explanation: ps.mobilePerformance !== null
        ? `Lighthouse mobile performance score: ${ps.mobilePerformance}/100.`
        : 'Not tested without PageSpeed Insights API. Viewport tag is ' + (hp.viewport ? 'present.' : 'missing.'),
      impact: 'Search engines primarily evaluate mobile experience via mobile-first indexing.',
      recommendedFix: 'Optimize hero payload, compress images, and reduce JavaScript execution on mobile CPUs.',
      priority: 'High',
      confidence: ps.mobilePerformance !== null ? 'Verified' : 'Unavailable',
    },
    {
      id: 'tech-desktop-perf',
      category: 'Website Performance',
      name: 'Desktop Performance',
      status: ps.desktopPerformance === null ? 'Not Tested' : ps.desktopPerformance >= 90 ? 'Passed' : ps.desktopPerformance >= 50 ? 'Warning' : 'Failed',
      explanation: ps.desktopPerformance !== null
        ? `Lighthouse desktop performance score: ${ps.desktopPerformance}/100.`
        : 'Not tested without PageSpeed Insights API.',
      impact: 'Fast desktop load times improve engagement and conversion rates.',
      recommendedFix: 'Use a CDN, enable Brotli compression, and minimize unused CSS/JS bundles.',
      priority: 'Medium',
      confidence: ps.desktopPerformance !== null ? 'Verified' : 'Unavailable',
    },
    {
      id: 'tech-img-format',
      category: 'Website Performance',
      name: 'Image Formats & Compression',
      status: hp.imageTotal === 0 ? 'Not Tested' : modernImgRatio >= 0.5 ? 'Passed' : 'Warning',
      explanation:
        hp.imageTotal === 0
          ? 'No server-rendered <img> tags detected.'
          : `${hp.imagesModernFormat} of ${hp.imageTotal} images reference modern WebP/AVIF formats.`,
      impact: 'Modern image formats shrink download sizes by 25–50% versus legacy JPEG/PNG.',
      recommendedFix: 'Convert large hero and product photos to AVIF or WebP with responsive srcset sizes.',
      priority: hp.imageTotal > 0 && modernImgRatio < 0.5 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-caching',
      category: 'Website Performance',
      name: 'Browser Caching & Compression Headers',
      status: isCompressed && hasCaching ? 'Passed' : 'Warning',
      explanation: `Content-Encoding: ${hp.headers.contentEncoding || 'none'} · Cache-Control: ${hp.headers.cacheControl || 'none'}.`,
      impact: 'Reduces bandwidth and speeds up repeat page loads.',
      recommendedFix: 'Enable Brotli/Gzip compression and set long-lived immutable Cache-Control headers on versioned assets.',
      priority: !isCompressed ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-js-css',
      category: 'Website Performance',
      name: 'JavaScript & CSS Asset Footprint',
      status: hp.scriptCount <= 12 && hp.stylesheetCount <= 6 ? 'Passed' : 'Warning',
      explanation: `Detected ${hp.scriptCount} external <script> tag(s) and ${hp.stylesheetCount} external stylesheet link(s).`,
      impact: 'Excessive script/style tags increase main-thread blocking and delay rendering.',
      recommendedFix: 'Bundle, code-split, defer non-essential scripts, and remove unused CSS rules.',
      priority: hp.scriptCount > 15 ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    // Structured Data
    {
      id: 'tech-schema-any',
      category: 'Structured Data',
      name: 'Schema Markup Detected',
      status: hasAnySchema ? 'Passed' : 'Warning',
      explanation: hasAnySchema
        ? `Detected schema types: ${hp.schemaTypes.join(', ') || 'Microdata'}.`
        : 'No JSON-LD or Microdata structured data found on the homepage.',
      impact: 'Structured data helps search engines and AI systems parse entities, offerings, and facts reliably.',
      recommendedFix: 'Add valid JSON-LD structured data matching visible homepage content.',
      priority: hasAnySchema ? 'Low' : 'Medium',
      confidence: 'Verified',
      measuredValue: hp.schemaTypes.length > 0 ? hp.schemaTypes.join(', ') : 'None',
    },
    {
      id: 'tech-schema-org',
      category: 'Structured Data',
      name: 'Organization Schema',
      status: hasOrgSchema ? 'Passed' : 'Warning',
      explanation: hasOrgSchema
        ? 'Organization schema found in JSON-LD.'
        : 'No Organization schema type detected on the homepage.',
      impact: 'Clarifies official brand name, logo, contact info, and sameAs profiles for entity graphs.',
      recommendedFix: 'Embed Organization JSON-LD with name, url, logo, contactPoint, and official social sameAs URLs.',
      priority: hasOrgSchema ? 'Low' : 'Medium',
      confidence: 'Verified',
    },
    {
      id: 'tech-schema-local',
      category: 'Structured Data',
      name: 'LocalBusiness Schema',
      status: hasLocalSchema ? 'Passed' : hp.hasAddressCue ? 'Warning' : 'Not Tested',
      explanation: hasLocalSchema
        ? 'LocalBusiness schema detected.'
        : hp.hasAddressCue
        ? 'Address cues appear on page without LocalBusiness markup.'
        : 'Only applicable if the business serves physical locations or regional service areas.',
      impact: 'Strengthens local search eligibility and map/entity clarity.',
      recommendedFix: 'If serving local customers, add LocalBusiness schema with address, phone, geo, and openingHours.',
      priority: !hasLocalSchema && hp.hasAddressCue ? 'Medium' : 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'tech-schema-product',
      category: 'Structured Data',
      name: 'Product Schema',
      status: hasProductSchema ? 'Passed' : 'Not Tested',
      explanation: hasProductSchema
        ? 'Product schema detected on homepage.'
        : 'Not detected on homepage (verify directly on product detail pages if e-commerce).',
      impact: 'Enables rich product snippets (price, availability, reviews) where applicable.',
      recommendedFix: 'Add Product JSON-LD on individual product pages with accurate offers and SKU fields.',
      priority: 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'tech-schema-article',
      category: 'Structured Data',
      name: 'Article Schema',
      status: hasArticleSchema ? 'Passed' : 'Not Tested',
      explanation: hasArticleSchema
        ? 'Article/BlogPosting schema detected.'
        : 'Not detected on homepage (verify directly on blog/resource article pages).',
      impact: 'Signals author, headline, and publication/modification dates clearly.',
      recommendedFix: 'Implement Article/BlogPosting JSON-LD with author, datePublished, and dateModified on editorial pages.',
      priority: 'Low',
      confidence: 'Inferred',
    },
    {
      id: 'tech-schema-breadcrumb',
      category: 'Structured Data',
      name: 'Breadcrumb Schema',
      status: hasBreadcrumbSchema ? 'Passed' : 'Warning',
      explanation: hasBreadcrumbSchema
        ? 'BreadcrumbList schema detected.'
        : 'No BreadcrumbList schema found on the homepage.',
      impact: 'Clarifies site architecture and enhances search snippet URL display.',
      recommendedFix: 'Add BreadcrumbList JSON-LD on internal category, service, product, and blog pages.',
      priority: 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-schema-faq',
      category: 'Structured Data',
      name: 'FAQ Schema',
      status: hasFaqSchema ? 'Passed' : hp.hasFaqContent ? 'Warning' : 'Not Tested',
      explanation: hasFaqSchema
        ? 'FAQPage schema detected.'
        : hp.hasFaqContent
        ? 'FAQ/question content appears on the page without corresponding FAQPage schema.'
        : 'No dedicated FAQ section detected on homepage.',
      impact: 'Makes question-and-answer pairs machine-readable for answer engines and AI parsers.',
      recommendedFix: 'Add a concise visible FAQ section addressing buyer questions paired with matching FAQPage JSON-LD.',
      priority: hp.hasFaqContent && !hasFaqSchema ? 'Medium' : 'Low',
      confidence: 'Verified',
    },
    {
      id: 'tech-schema-valid',
      category: 'Structured Data',
      name: 'Structured Data Validation',
      status: hasAnySchema ? 'Passed' : 'Not Tested',
      explanation: hasAnySchema
        ? 'JSON-LD blocks parsed cleanly as valid JSON. Verify rich-result eligibility with Google Rich Results Test.'
        : 'No structured data blocks present to validate.',
      impact: 'Malformed JSON-LD prevents crawlers from reading structured data.',
      recommendedFix: 'Test updated markup using the official Rich Results Test and Schema Markup Validator.',
      priority: 'Low',
      confidence: 'Inferred',
    },
  ];

  // --- Content Metrics ---
  const readability = getFleschReadingEase(hp.wordCount, hp.sentenceCount, hp.syllableCount);
  const contentMetrics: ContentMetrics = {
    wordCount: hp.wordCount,
    paragraphCount: hp.paragraphCount,
    sentenceCount: hp.sentenceCount,
    avgWordsPerSentence: Math.round((hp.wordCount / hp.sentenceCount) * 10) / 10,
    fleschReadingEase: readability.score,
    readabilityLabel: readability.label,
    headingCount: {
      h1: hp.h1Texts.length,
      h2: hp.h2Texts.length,
      h3: hp.h3Texts.length,
    },
    questionHeadingsCount: hp.questionHeadings.length,
    ctaSignals: hp.ctaSignals,
    hasFaqContent: hp.hasFaqContent,
    hasAuthorInfo: hp.hasAuthorInfo,
    hasDateInfo: hp.hasDateInfo,
    trustSignalsFound: hp.trustSignals,
    externalCitationCount: hp.externalLinks.length,
  };

  // --- AEO Factors ---
  const aeoFactors: AiSearchFactor[] = [
    {
      id: 'aeo-questions',
      label: 'Question-Based Content & Headings',
      status: hp.questionHeadings.length >= 2 ? 'Passed' : hp.questionHeadings.length === 1 ? 'Warning' : 'Failed',
      score: hp.questionHeadings.length >= 3 ? 92 : hp.questionHeadings.length === 2 ? 78 : hp.questionHeadings.length === 1 ? 58 : 30,
      finding:
        hp.questionHeadings.length > 0
          ? `Detected ${hp.questionHeadings.length} question-phrased heading(s) on the homepage.`
          : 'No question-style H2/H3 headings detected on the homepage.',
      recommendation: 'Add 4–6 H2/H3 headings mirroring real buyer questions (what, how, pricing, comparison).',
      confidence: 'Verified',
    },
    {
      id: 'aeo-direct-answer',
      label: 'Direct Answer Formatting',
      status: hp.paragraphCount >= 3 && readability.score >= 50 ? 'Passed' : 'Warning',
      score: hp.paragraphCount >= 4 ? (readability.score >= 55 ? 84 : 68) : 45,
      finding: `${hp.paragraphCount} substantive paragraph(s) found; average sentence length is ${contentMetrics.avgWordsPerSentence} words.`,
      recommendation: 'Place crisp 40–60 word direct answers immediately underneath question headings before elaborating.',
      confidence: 'Inferred',
    },
    {
      id: 'aeo-faq',
      label: 'FAQ Content & Schema Readiness',
      status: hasFaqSchema ? 'Passed' : hp.hasFaqContent ? 'Warning' : 'Failed',
      score: hasFaqSchema ? 95 : hp.hasFaqContent ? 65 : 28,
      finding: hasFaqSchema
        ? 'FAQ content and FAQPage schema are both present.'
        : hp.hasFaqContent
        ? 'FAQ-style content exists, but FAQPage JSON-LD schema is missing.'
        : 'No FAQ section or FAQPage schema detected.',
      recommendation: 'Add a concise buyer FAQ block addressing pricing, process, timeline, and alternatives.',
      confidence: 'Verified',
    },
    {
      id: 'aeo-structure',
      label: 'Clear Heading & Snippet Hierarchy',
      status: hp.h1Texts.length === 1 && hp.h2Texts.length >= 2 ? 'Passed' : 'Warning',
      score: hp.h1Texts.length === 1 && hp.h2Texts.length >= 3 ? 90 : hp.h2Texts.length >= 1 ? 68 : 35,
      finding: `Hierarchy: ${hp.h1Texts.length} H1, ${hp.h2Texts.length} H2, ${hp.h3Texts.length} H3.`,
      recommendation: 'Use clean semantic HTML headings with bulleted lists and summary tables for extractable snippets.',
      confidence: 'Verified',
    },
    {
      id: 'aeo-entity',
      label: 'Entity Clarity & Structured Data',
      status: hasOrgSchema || hp.schemaTypes.length >= 2 ? 'Passed' : hp.schemaTypes.length === 1 ? 'Warning' : 'Failed',
      score: hasOrgSchema ? 88 : hp.schemaTypes.length > 0 ? 64 : 30,
      finding:
        hp.schemaTypes.length > 0
          ? `Detected structured types: ${hp.schemaTypes.join(', ')}.`
          : 'No structured data clarifies entity type or offerings.',
      recommendation: 'Add Organization and Service/Product JSON-LD defining clearly who you are, what you offer, and who it serves.',
      confidence: 'Verified',
    },
    {
      id: 'aeo-intent',
      label: 'Conversational & Search Intent Alignment',
      status: hp.wordCount >= 400 && hp.ctaSignals.length > 0 ? 'Passed' : 'Warning',
      score: hp.wordCount >= 500 && hp.ctaSignals.length >= 1 ? 82 : hp.wordCount >= 250 ? 60 : 38,
      finding: `${hp.wordCount} words of visible text with ${hp.ctaSignals.length} CTA cue(s).`,
      recommendation: 'Address informational, comparative, and action-oriented intent explicitly with scannable sections.',
      confidence: 'Inferred',
    },
  ];

  // --- GEO Factors ---
  const geoFactors: AiSearchFactor[] = [
    {
      id: 'geo-brand',
      label: 'Brand Entity Information',
      status: hasOrgSchema && hp.title ? 'Passed' : hp.title && hp.trustSignals.length >= 2 ? 'Warning' : 'Failed',
      score: hasOrgSchema ? 90 : hp.trustSignals.length >= 2 ? 64 : 38,
      finding: `Brand signals found: ${hp.trustSignals.length} trust link(s)/cue(s); Organization schema ${hasOrgSchema ? 'present' : 'missing'}.`,
      recommendation: 'Maintain a concise, consistent brand boilerplate describing your category, audience, and differentiator.',
      confidence: 'Verified',
    },
    {
      id: 'geo-trust',
      label: 'Trust & Transparency Signals',
      status: hp.trustSignals.length >= 4 ? 'Passed' : hp.trustSignals.length >= 2 ? 'Warning' : 'Failed',
      score: clamp(25 + hp.trustSignals.length * 16),
      finding:
        hp.trustSignals.length > 0
          ? `Detected: ${hp.trustSignals.join(', ')}.`
          : 'Few trust links (About, Contact, Privacy, Terms) detected in homepage HTML.',
      recommendation: 'Surface About, Contact, Privacy, Terms, and verifiable business contact details visibly in navigation/footer.',
      confidence: 'Verified',
    },
    {
      id: 'geo-expertise',
      label: 'Author & Expertise Signals (E-E-A-T)',
      status: hp.hasAuthorInfo || hp.hasDateInfo ? 'Passed' : 'Warning',
      score: hp.hasAuthorInfo && hp.hasDateInfo ? 88 : hp.hasAuthorInfo || hp.hasDateInfo ? 65 : 35,
      finding: `Author attribution: ${hp.hasAuthorInfo ? 'detected' : 'not detected'} · Date metadata: ${hp.hasDateInfo ? 'detected' : 'not detected'}.`,
      recommendation: 'Add named author bios with credentials and visible last-updated dates on editorial and guide pages.',
      confidence: 'Verified',
    },
    {
      id: 'geo-citations',
      label: 'Factual Density, Statistics & Citations',
      status: hp.hasStatisticsCue && hp.externalLinks.length >= 2 ? 'Passed' : hp.hasStatisticsCue || hp.externalLinks.length >= 1 ? 'Warning' : 'Failed',
      score: clamp((hp.hasStatisticsCue ? 45 : 15) + Math.min(45, hp.externalLinks.length * 12)),
      finding: `${hp.hasStatisticsCue ? 'Numeric/statistical claims detected' : 'Few quantified proof points detected'} · ${hp.externalLinks.length} outbound link(s).`,
      recommendation: 'Support claims with specific metrics, dates, original case studies, and links to credible primary sources.',
      confidence: 'Inferred',
    },
    {
      id: 'geo-clarity',
      label: 'Content Clarity & Topical Depth',
      status: hp.wordCount >= 550 && readability.score >= 45 ? 'Passed' : hp.wordCount >= 250 ? 'Warning' : 'Failed',
      score: clamp((hp.wordCount >= 700 ? 50 : hp.wordCount >= 400 ? 38 : 20) + (readability.score >= 50 ? 40 : 25)),
      finding: `${hp.wordCount} words on homepage · Flesch Reading Ease: ${readability.score}/100 (${readability.label}).`,
      recommendation: 'Replace vague marketing claims with concrete feature explanations, use cases, and comparison tables.',
      confidence: 'Verified',
    },
    {
      id: 'geo-internal-context',
      label: 'Contextual Internal Linking',
      status: hp.internalLinks.length >= 8 ? 'Passed' : hp.internalLinks.length >= 4 ? 'Warning' : 'Failed',
      score: clamp(20 + Math.min(72, hp.internalLinks.length * 7) * (hp.descriptiveAnchorRatio >= 0.7 ? 1 : 0.85)),
      finding: `${hp.internalLinks.length} internal links with ${Math.round(hp.descriptiveAnchorRatio * 100)}% descriptive anchor text.`,
      recommendation: 'Interlink topic clusters (pillar pages, supporting articles, case studies, FAQ) with clear descriptive anchors.',
      confidence: 'Verified',
    },
    {
      id: 'geo-third-party',
      label: 'Third-Party Brand Mentions',
      status: 'Not Tested',
      finding: 'External web mentions and AI platform citations cannot be verified without connected third-party data providers.',
      recommendation: 'Build verified mentions across industry directories, review platforms, digital PR, and partner publications.',
      score: 50,
      confidence: 'Unavailable',
    },
  ];

  // Calculate all 8 scores transparently
  const onPageScore = averageScore(onPageFactors.map((f) => ({ score: f.score })));
  const technicalPassedScore = averageScore(
    technicalChecks
      .filter((t) => t.status !== 'Not Tested')
      .map((t) => ({
        score: t.status === 'Passed' ? 96 : t.status === 'Warning' ? 60 : 20,
        weight: t.priority === 'High' ? 2 : t.priority === 'Medium' ? 1.3 : 0.8,
      }))
  );
  const contentDepthScore = clamp(
    (hp.wordCount >= 650 ? 92 : hp.wordCount >= 350 ? 74 : hp.wordCount >= 180 ? 52 : 28) * 0.4 +
      readability.score * 0.25 +
      hierarchyScore * 0.2 +
      (hp.ctaSignals.length > 0 ? 88 : 48) * 0.15
  );
  const keywordScore = clamp(kwUsageScore * 0.45 + kwPlacementScore * 0.4 + (hp.title && hp.metaDescription ? 88 : 45) * 0.15);
  const aeoScore = averageScore(aeoFactors.map((f) => ({ score: f.score })));
  const geoScore = averageScore(
    geoFactors.filter((f) => f.status !== 'Not Tested').map((f) => ({ score: f.score }))
  );

  const overallScore = clamp(
    onPageScore * 0.22 +
      technicalPassedScore * 0.2 +
      contentDepthScore * 0.16 +
      keywordScore * 0.1 +
      performanceScore * 0.12 +
      aeoScore * 0.1 +
      geoScore * 0.1
  );

  const scores: ScoreBreakdownItem[] = [
    {
      id: 'overall',
      label: 'Overall SEO Score',
      shortLabel: 'Overall',
      score: overallScore,
      maxScore: 100,
      isProvisional: !ps.used,
      interpretation: interpretScore(overallScore),
      methodology: 'Weighted composite: On-Page (22%), Technical (20%), Content (16%), Performance (12%), Keywords (10%), AEO (10%), GEO (10%).',
      dataNote: ps.used ? undefined : 'Provisional: PageSpeed Core Web Vitals unavailable.',
    },
    {
      id: 'onPage',
      label: 'On-Page SEO Score',
      shortLabel: 'On-Page',
      score: onPageScore,
      maxScore: 100,
      isProvisional: false,
      interpretation: interpretScore(onPageScore),
      methodology: 'Average of 15 verified HTML metadata, heading, linking, image, canonical, and Open Graph checks.',
    },
    {
      id: 'technical',
      label: 'Technical SEO Score',
      shortLabel: 'Technical',
      score: technicalPassedScore,
      maxScore: 100,
      isProvisional: !ps.used,
      interpretation: interpretScore(technicalPassedScore),
      methodology: 'Priority-weighted average across all testable accessibility, indexing, header, and schema checks.',
      dataNote: ps.used ? undefined : 'Excludes untested Core Web Vitals checks.',
    },
    {
      id: 'content',
      label: 'Content Quality Score',
      shortLabel: 'Content',
      score: contentDepthScore,
      maxScore: 100,
      isProvisional: false,
      interpretation: interpretScore(contentDepthScore),
      methodology: 'Weighted blend of word depth (40%), Flesch readability (25%), heading hierarchy (20%), and CTA clarity (15%).',
    },
    {
      id: 'keywords',
      label: 'Keyword Optimization Score',
      shortLabel: 'Keywords',
      score: keywordScore,
      maxScore: 100,
      isProvisional: true,
      interpretation: interpretScore(keywordScore),
      methodology: 'Measures alignment of primary title/H1 terms across body copy and meta elements. Search volume data not connected.',
      dataNote: 'Based on on-page topical alignment; no external ranking data.',
    },
    {
      id: 'performance',
      label: 'Website Performance Score',
      shortLabel: 'Performance',
      score: performanceScore,
      maxScore: 100,
      isProvisional: !ps.used,
      interpretation: interpretScore(performanceScore),
      methodology: ps.used
        ? 'Blended Lighthouse score from Google PageSpeed Insights (65% mobile, 35% desktop).'
        : 'Provisional proxy from HTML fetch TTFB, document size, compression, caching, and image optimization hints.',
      dataNote: ps.used ? undefined : 'Provisional: configure PageSpeed Insights API for real CWV.',
    },
    {
      id: 'aeo',
      label: 'AEO Score',
      shortLabel: 'AEO',
      score: aeoScore,
      maxScore: 100,
      isProvisional: false,
      interpretation: interpretScore(aeoScore),
      methodology: 'Evaluates question-based headings, direct-answer formatting, FAQ content/schema, heading structure, and entity markup.',
    },
    {
      id: 'geo',
      label: 'GEO Score',
      shortLabel: 'GEO',
      score: geoScore,
      maxScore: 100,
      isProvisional: true,
      interpretation: interpretScore(geoScore),
      methodology: 'Evaluates testable brand, trust, expertise, citation, clarity, and internal link signals. Third-party mentions untested.',
      dataNote: 'Excludes external AI platform citation tracking.',
    },
  ];

  // --- Top 10 Issues to Fix First ---
  const candidateIssues: Array<Omit<PriorityIssue, 'rank'> & { weight: number }> = [];

  for (const factor of onPageFactors) {
    if (factor.status === 'Failed' || factor.status === 'Warning') {
      const weight =
        (factor.priority === 'High' ? 100 : factor.priority === 'Medium' ? 65 : 30) +
        (factor.status === 'Failed' ? 30 : 10) +
        (100 - factor.score) * 0.2;
      candidateIssues.push({
        id: `issue-${factor.id}`,
        title: `${factor.parameter}: ${factor.status}`,
        area: 'On-Page SEO',
        priority: factor.priority,
        seoImpact: factor.priority === 'High' ? 'High' : factor.priority === 'Medium' ? 'Moderate' : 'Low',
        uxImpact: factor.id === 'op-alt' || factor.id === 'op-headings' ? 'High' : 'Moderate',
        difficulty: factor.id === 'op-img-opt' ? 'Moderate' : 'Easy',
        summary: factor.issue,
        fix: factor.recommendedSolution,
        weight,
      });
    }
  }

  for (const check of technicalChecks) {
    if (check.status === 'Failed' || (check.status === 'Warning' && check.priority !== 'Low')) {
      const weight =
        (check.priority === 'High' ? 105 : 68) + (check.status === 'Failed' ? 32 : 8);
      candidateIssues.push({
        id: `issue-${check.id}`,
        title: `${check.name}: ${check.status}`,
        area: 'Technical SEO',
        priority: check.priority,
        seoImpact: check.priority === 'High' ? 'High' : 'Moderate',
        uxImpact: check.category === 'Website Performance' ? 'High' : 'Moderate',
        difficulty: check.category === 'Structured Data' ? 'Moderate' : check.id === 'tech-https' ? 'Complex' : 'Easy',
        summary: check.explanation,
        fix: check.recommendedFix,
        weight,
      });
    }
  }

  for (const aeo of aeoFactors) {
    if (aeo.status === 'Failed') {
      candidateIssues.push({
        id: `issue-${aeo.id}`,
        title: `${aeo.label}`,
        area: 'AI Search (AEO)',
        priority: 'Medium',
        seoImpact: 'Moderate',
        uxImpact: 'Moderate',
        difficulty: 'Moderate',
        summary: aeo.finding,
        fix: aeo.recommendation,
        weight: 72,
      });
    }
  }

  for (const geo of geoFactors) {
    if (geo.status === 'Failed') {
      candidateIssues.push({
        id: `issue-${geo.id}`,
        title: `${geo.label}`,
        area: 'AI Search (GEO)',
        priority: 'Medium',
        seoImpact: 'Moderate',
        uxImpact: 'High',
        difficulty: 'Moderate',
        summary: geo.finding,
        fix: geo.recommendation,
        weight: 70,
      });
    }
  }

  const dedupedIssues = candidateIssues
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10)
    .map((item, idx) => {
      const { weight: _weight, ...rest } = item;
      return { ...rest, rank: idx + 1 };
    });

  const actionPlan: ActionPlan = {
    immediate: dedupedIssues
      .filter((i) => i.priority === 'High' || i.difficulty === 'Easy')
      .slice(0, 4)
      .map((i) => `${i.title} — ${i.fix}`),
    shortTerm: dedupedIssues
      .filter((i) => i.priority === 'Medium' && i.difficulty !== 'Complex')
      .slice(0, 4)
      .map((i) => `${i.title} — ${i.fix}`),
    longTerm: [
      'Publish topic-cluster content hubs targeting question-based and long-tail buyer intent.',
      'Build authoritative brand citations, case studies, and original research to strengthen GEO signals.',
      'Connect Google Search Console and PageSpeed Insights monitoring to track verified rankings and Core Web Vitals.',
    ],
  };

  if (actionPlan.immediate.length === 0) {
    actionPlan.immediate.push('Review existing title tags, meta descriptions, and CTAs on top landing pages for conversion clarity.');
  }
  if (actionPlan.shortTerm.length === 0) {
    actionPlan.shortTerm.push('Add structured FAQ content and Organization/Breadcrumb JSON-LD across core service pages.');
  }

  return {
    overallScore,
    scores,
    onPageFactors,
    performanceMetrics,
    technicalChecks,
    contentMetrics,
    aeoFactors,
    geoFactors,
    aeoScore,
    geoScore,
    topIssues: dedupedIssues,
    actionPlan,
    scoringMethodology:
      'Overall score uses transparent deterministic weights: On-Page SEO (22%), Technical SEO (20%), Content Quality (16%), Website Performance (12%), Keyword Optimization (10%), AEO (10%), and GEO (10%). Scores marked Provisional exclude external data sources not connected (such as Google PageSpeed Insights Core Web Vitals or third-party citation indexes).',
  };
}

export function buildBaselineAiSearch(
  domain: string,
  det: DeterministicAuditOutput
): AiSearchAnalysis {
  const gaps = [...det.aeoFactors, ...det.geoFactors]
    .filter((f) => f.status === 'Failed' || f.status === 'Warning')
    .map((f) => `${f.label}: ${f.finding}`);

  const recommendations = [...det.aeoFactors, ...det.geoFactors]
    .filter((f) => f.status !== 'Passed')
    .map((f) => f.recommendation)
    .slice(0, 8);

  const schemaExample = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: domain,
          url: `https://${domain}`,
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What services or products does ${domain} provide?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Replace with a concise 1–2 sentence factual summary of your primary offering and target audience.',
              },
            },
          ],
        },
      ],
    },
    null,
    2
  );

  return {
    aeoScore: det.aeoScore,
    geoScore: det.geoScore,
    readinessSummary:
      'Scores reflect structural readiness signals measured directly from your crawled HTML. Actual citations or rankings in Google AI search, ChatGPT search, or Perplexity cannot be claimed without verified platform-specific telemetry.',
    platformReadiness: [
      {
        platform: 'Google AI Search Experiences',
        readiness: det.aeoScore >= 75 ? 'Strong' : det.aeoScore >= 55 ? 'Moderate' : 'Limited',
        note: 'Evaluated via crawlability, heading structure, FAQ presence, and structured data signals.',
      },
      {
        platform: 'ChatGPT Search',
        readiness: det.geoScore >= 75 ? 'Strong' : det.geoScore >= 55 ? 'Moderate' : 'Limited',
        note: 'Evaluated via robots.txt access, clear factual copy, brand clarity, and trust signals.',
      },
      {
        platform: 'Perplexity',
        readiness: (det.aeoScore + det.geoScore) / 2 >= 75 ? 'Strong' : (det.aeoScore + det.geoScore) / 2 >= 55 ? 'Moderate' : 'Limited',
        note: 'Evaluated via direct-answer readability, statistical/source citations, and entity structure.',
      },
    ],
    aeoFactors: det.aeoFactors,
    geoFactors: det.geoFactors,
    gaps,
    recommendations,
    suggestedFaqs: [],
    suggestedSchemaMarkup: schemaExample,
    contentImprovements: [
      'Lead each key section with a concise, direct factual answer before expanding into details.',
      'Add visible About, Author, and contact details to strengthen entity verification.',
    ],
    entityOpportunities: [
      `Publish consistent Organization JSON-LD linking ${domain} with verified social profiles via sameAs.`,
      'Define core product/service categories clearly in H1, intro copy, and structured data.',
    ],
  };
}
