import * as cheerio from 'cheerio';
import { normalizeAndParseUrl, safeFetch, sanitizeText } from './security.ts';
import type { CrawledPageSummary } from '../src/types/audit.ts';

export interface ParsedPageDetails {
  summary: CrawledPageSummary;
  finalUrl: string;
  title: string;
  metaDescription: string;
  canonical: string;
  metaRobots: string;
  viewport: string;
  lang: string;
  hasFavicon: boolean;
  ogTags: Record<string, string>;
  twitterTags: Record<string, string>;
  h1Texts: string[];
  h2Texts: string[];
  h3Texts: string[];
  bodyText: string;
  paragraphCount: number;
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  imageTotal: number;
  imagesMissingAlt: number;
  imagesEmptyAlt: number;
  imagesModernFormat: number;
  imagesWithDimensions: number;
  imagesLazyLoaded: number;
  internalLinks: string[];
  externalLinks: string[];
  descriptiveAnchorRatio: number;
  schemaTypes: string[];
  hasMicrodata: boolean;
  scriptCount: number;
  stylesheetCount: number;
  inlineStyleCount: number;
  headers: {
    contentEncoding: string;
    cacheControl: string;
    hsts: string;
    csp: string;
    xContentTypeOptions: string;
    contentType: string;
  };
  questionHeadings: string[];
  ctaSignals: string[];
  hasFaqContent: boolean;
  hasAuthorInfo: boolean;
  hasDateInfo: boolean;
  trustSignals: string[];
  hasEmailOrPhone: boolean;
  hasAddressCue: boolean;
  hasStatisticsCue: boolean;
  socialLinksCount: number;
}

export interface PageSpeedData {
  configured: boolean;
  used: boolean;
  note: string;
  mobilePerformance: number | null;
  desktopPerformance: number | null;
  accessibilityScore: number | null;
  seoScore: number | null;
  bestPracticesScore: number | null;
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
  fcpMs: number | null;
  totalByteWeight: number | null;
}

export interface CrawlResult {
  requestedUrl: string;
  finalUrl: string;
  domain: string;
  httpsEnabled: boolean;
  homepage: ParsedPageDetails;
  pages: CrawledPageSummary[];
  subpages: ParsedPageDetails[];
  robotsTxtFound: boolean;
  robotsTxtDisallowPaths: string[];
  robotsTxtSitemaps: string[];
  sitemapFound: boolean;
  sitemapUrlCount: number | null;
  brokenLinks: Array<{ url: string; status: number | null; error?: string }>;
  redirectedLinks: Array<{ from: string; to: string; hops: number }>;
  duplicateTitles: string[];
  pageSpeed: PageSpeedData;
}

const QUESTION_RE = /^(who|what|when|where|why|how|can|does|do|is|are|should|will|which)\b|\?$/i;
const CTA_PHRASES = [
  'get started',
  'start free',
  'book a demo',
  'request a quote',
  'contact us',
  'sign up',
  'try free',
  'schedule',
  'buy now',
  'shop now',
  'learn more',
  'download',
  'subscribe',
  'free trial',
];

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return matches ? Math.max(1, matches.length) : 1;
}

function collectSchemaTypes(node: unknown, out: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectSchemaTypes(item, out);
    return;
  }
  if (typeof node === 'object') {
    const record = node as Record<string, unknown>;
    const t = record['@type'];
    if (typeof t === 'string' && t.trim()) out.add(t.trim());
    if (Array.isArray(t)) {
      for (const entry of t) {
        if (typeof entry === 'string' && entry.trim()) out.add(entry.trim());
      }
    }
    if (record['@graph']) collectSchemaTypes(record['@graph'], out);
  }
}

function parseRobotsTxt(text: string): { disallow: string[]; sitemaps: string[] } {
  const disallow: string[] = [];
  const sitemaps: string[] = [];
  let inStarGroup = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split('#')[0]?.trim() ?? '';
    if (!line) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();

    if (key === 'user-agent') {
      inStarGroup = val === '*';
    } else if (key === 'disallow' && inStarGroup && val) {
      disallow.push(val);
    } else if (key === 'sitemap' && val) {
      sitemaps.push(val);
    }
  }
  return { disallow, sitemaps };
}

function isBlockedByRobots(pathname: string, disallowPaths: string[]): boolean {
  for (const rule of disallowPaths) {
    if (rule === '/') return true;
    if (rule && !rule.includes('*') && pathname.startsWith(rule)) return true;
  }
  return false;
}

function extractSitemapCount(xml: string): number {
  const locMatches = xml.match(/<loc>\s*https?:\/\/[^<]+<\/loc>/gi);
  return locMatches ? locMatches.length : 0;
}

function parseHtmlPage(
  html: string,
  url: string,
  statusCode: number,
  elapsedMs: number,
  headers: Response['headers']
): ParsedPageDetails {
  const $ = cheerio.load(html);
  const baseUrl = new URL(url);

  const title = sanitizeText($('title').first().text(), 300);
  const metaDescription = sanitizeText(
    $('meta[name="description" i]').attr('content') ?? '',
    500
  );
  const canonicalRaw = $('link[rel="canonical" i]').attr('href') ?? '';
  let canonical = '';
  if (canonicalRaw) {
    try {
      canonical = new URL(canonicalRaw, baseUrl).toString();
    } catch {
      canonical = sanitizeText(canonicalRaw, 300);
    }
  }
  const metaRobots = sanitizeText($('meta[name="robots" i]').attr('content') ?? '', 200);
  const viewport = sanitizeText($('meta[name="viewport" i]').attr('content') ?? '', 200);
  const lang = sanitizeText($('html').attr('lang') ?? '', 40);
  const hasFavicon = $('link[rel*="icon" i]').length > 0;

  const ogTags: Record<string, string> = {};
  $('meta[property^="og:" i]').each((_, el) => {
    const prop = $(el).attr('property')?.toLowerCase();
    const content = sanitizeText($(el).attr('content') ?? '', 300);
    if (prop && content) ogTags[prop] = content;
  });

  const twitterTags: Record<string, string> = {};
  $('meta[name^="twitter:" i]').each((_, el) => {
    const name = $(el).attr('name')?.toLowerCase();
    const content = sanitizeText($(el).attr('content') ?? '', 300);
    if (name && content) twitterTags[name] = content;
  });

  const h1Texts: string[] = [];
  $('h1').each((_, el) => {
    const text = sanitizeText($(el).text(), 200);
    if (text) h1Texts.push(text);
  });
  const h2Texts: string[] = [];
  $('h2').each((_, el) => {
    const text = sanitizeText($(el).text(), 200);
    if (text) h2Texts.push(text);
  });
  const h3Texts: string[] = [];
  $('h3').each((_, el) => {
    const text = sanitizeText($(el).text(), 200);
    if (text) h3Texts.push(text);
  });

  const schemaSet = new Set<string>();
  $('script[type="application/ld+json" i]').each((_, el) => {
    const raw = $(el).contents().text().trim();
    if (!raw) return;
    try {
      collectSchemaTypes(JSON.parse(raw), schemaSet);
    } catch {
      // Malformed JSON-LD block; ignore parse failure gracefully
    }
  });
  const hasMicrodata = $('[itemscope][itemtype]').length > 0;

  const scriptCount = $('script[src]').length;
  const stylesheetCount = $('link[rel="stylesheet" i]').length;
  const inlineStyleCount = $('style').length;

  let imageTotal = 0;
  let imagesMissingAlt = 0;
  let imagesEmptyAlt = 0;
  let imagesModernFormat = 0;
  let imagesWithDimensions = 0;
  let imagesLazyLoaded = 0;

  $('img').each((_, el) => {
    imageTotal += 1;
    const alt = $(el).attr('alt');
    if (alt === undefined) imagesMissingAlt += 1;
    else if (alt.trim() === '') imagesEmptyAlt += 1;

    const src = ($(el).attr('src') ?? $(el).attr('data-src') ?? '').toLowerCase();
    if (src.includes('.webp') || src.includes('.avif') || src.includes('fm=webp') || src.includes('f_auto')) {
      imagesModernFormat += 1;
    }
    if ($(el).attr('width') && $(el).attr('height')) {
      imagesWithDimensions += 1;
    }
    if (($(el).attr('loading') ?? '').toLowerCase() === 'lazy') {
      imagesLazyLoaded += 1;
    }
  });

  const internalSet = new Set<string>();
  const externalSet = new Set<string>();
  let totalLinks = 0;
  let descriptiveLinks = 0;
  const trustSignalsSet = new Set<string>();
  let socialLinksCount = 0;

  const genericAnchors = new Set(['click here', 'read more', 'here', 'more', 'link', 'view']);

  $('a[href]').each((_, el) => {
    const rawHref = ($(el).attr('href') ?? '').trim();
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;

    const anchorText = sanitizeText($(el).text(), 100).toLowerCase();
    if (anchorText) {
      totalLinks += 1;
      if (!genericAnchors.has(anchorText) && anchorText.length >= 3) {
        descriptiveLinks += 1;
      }
    }

    if (rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) return;

    let resolved: URL;
    try {
      resolved = new URL(rawHref, baseUrl);
    } catch {
      return;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
    resolved.hash = '';
    const hrefStr = resolved.toString();

    const lowerPath = resolved.pathname.toLowerCase();
    if (resolved.hostname.replace(/^www\./, '') === baseUrl.hostname.replace(/^www\./, '')) {
      internalSet.add(hrefStr);
      if (lowerPath.includes('about')) trustSignalsSet.add('About page link');
      if (lowerPath.includes('contact')) trustSignalsSet.add('Contact page link');
      if (lowerPath.includes('privacy')) trustSignalsSet.add('Privacy policy link');
      if (lowerPath.includes('terms')) trustSignalsSet.add('Terms of service link');
      if (lowerPath.includes('faq') || lowerPath.includes('help')) trustSignalsSet.add('FAQ / Help link');
      if (lowerPath.includes('author') || lowerPath.includes('team')) trustSignalsSet.add('Author / Team link');
    } else {
      externalSet.add(hrefStr);
      if (
        /linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com|github\.com/i.test(
          resolved.hostname
        )
      ) {
        socialLinksCount += 1;
      }
    }
  });

  // Extract main text without script/style/noscript/svg
  const $clean = cheerio.load(html);
  $clean('script, style, noscript, svg, template').remove();
  const paragraphCount = $clean('p').filter((_, el) => $clean(el).text().trim().length > 20).length;
  const fullBodyText = sanitizeText($clean('body').text(), 35000);
  const words = fullBodyText.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
  const wordCount = words.length;
  const sentences = fullBodyText.split(/[.!?]+/).filter((s) => s.trim().split(/\s+/).length >= 3);
  const sentenceCount = Math.max(1, sentences.length);
  const sampleWords = words.slice(0, 600);
  const sampleSyllables = sampleWords.reduce((sum, w) => sum + countSyllables(w), 0);
  const syllableCount =
    sampleWords.length > 0 ? Math.round((sampleSyllables / sampleWords.length) * wordCount) : 0;

  const lowerBody = fullBodyText.toLowerCase();
  const ctaSignals = CTA_PHRASES.filter((phrase) => lowerBody.includes(phrase));
  const questionHeadings = [...h2Texts, ...h3Texts].filter((h) => QUESTION_RE.test(h.trim()));
  const hasFaqContent =
    schemaSet.has('FAQPage') ||
    /frequently asked questions|\bfaq\b/i.test(fullBodyText) ||
    questionHeadings.length >= 2;
  const hasAuthorInfo =
    $('meta[name="author" i]').length > 0 ||
    $('[rel="author" i], [itemprop="author" i], .author, .byline').length > 0 ||
    /\bwritten by\b|\bby [A-Z][a-z]+ [A-Z][a-z]+/.test(fullBodyText);
  const hasDateInfo =
    $('time[datetime], meta[property="article:published_time" i], meta[property="article:modified_time" i]').length >
      0 || schemaSet.has('Article') || schemaSet.has('BlogPosting');
  const hasEmailOrPhone =
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(fullBodyText) ||
    /\+?\d[\d\s\-()]{7,}\d/.test(fullBodyText);
  const hasAddressCue =
    /\b(street|st\.|avenue|ave\.|boulevard|blvd\.|road|rd\.|suite|zip|postal)\b/i.test(fullBodyText) &&
    /\d{5}/.test(fullBodyText);
  const hasStatisticsCue = /\b\d{1,3}%|\b\d{1,3}(?:,\d{3})+\b|\b\d+\s*(?:million|billion|customers|clients|users)\b/i.test(
    fullBodyText
  );

  if (hasAuthorInfo) trustSignalsSet.add('Author attribution');
  if (hasDateInfo) trustSignalsSet.add('Publication/update date');
  if (hasEmailOrPhone) trustSignalsSet.add('Direct contact details');
  if (hasAddressCue) trustSignalsSet.add('Physical address cues');
  if (socialLinksCount > 0) trustSignalsSet.add('Linked social profiles');

  const htmlSizeBytes = Buffer.byteLength(html, 'utf8');
  const internalLinks = Array.from(internalSet);
  const externalLinks = Array.from(externalSet);
  const schemaTypes = Array.from(schemaSet);

  const summary: CrawledPageSummary = {
    url,
    statusCode,
    crawlState: 'Crawled',
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    h1Count: h1Texts.length,
    h1Text: h1Texts[0] ?? '',
    wordCount,
    imageCount: imageTotal,
    missingAltCount: imagesMissingAlt,
    internalLinkCount: internalLinks.length,
    externalLinkCount: externalLinks.length,
    canonical,
    metaRobots,
    schemaTypes,
    responseTimeMs: elapsedMs,
    htmlSizeBytes,
  };

  return {
    summary,
    finalUrl: url,
    title,
    metaDescription,
    canonical,
    metaRobots,
    viewport,
    lang,
    hasFavicon,
    ogTags,
    twitterTags,
    h1Texts,
    h2Texts,
    h3Texts,
    bodyText: fullBodyText.slice(0, 6000),
    paragraphCount,
    wordCount,
    sentenceCount,
    syllableCount,
    imageTotal,
    imagesMissingAlt,
    imagesEmptyAlt,
    imagesModernFormat,
    imagesWithDimensions,
    imagesLazyLoaded,
    internalLinks,
    externalLinks,
    descriptiveAnchorRatio: totalLinks > 0 ? descriptiveLinks / totalLinks : 1,
    schemaTypes,
    hasMicrodata,
    scriptCount,
    stylesheetCount,
    inlineStyleCount,
    headers: {
      contentEncoding: headers.get('content-encoding') ?? '',
      cacheControl: headers.get('cache-control') ?? '',
      hsts: headers.get('strict-transport-security') ?? '',
      csp: headers.get('content-security-policy') ?? '',
      xContentTypeOptions: headers.get('x-content-type-options') ?? '',
      contentType: headers.get('content-type') ?? '',
    },
    questionHeadings,
    ctaSignals,
    hasFaqContent,
    hasAuthorInfo,
    hasDateInfo,
    trustSignals: Array.from(trustSignalsSet),
    hasEmailOrPhone,
    hasAddressCue,
    hasStatisticsCue,
    socialLinksCount,
  };
}

function pickPriorityInternalLinks(links: string[], rootUrl: string, limit: number): string[] {
  const rootNorm = rootUrl.replace(/\/$/, '');
  const score = (u: string): number => {
    const p = new URL(u).pathname.toLowerCase();
    if (/about|company|team/.test(p)) return 10;
    if (/service|solution|feature|product/.test(p)) return 9;
    if (/faq|help|support/.test(p)) return 8;
    if (/pricing|plan/.test(p)) return 7;
    if (/blog|article|resource|guide/.test(p)) return 6;
    if (/contact/.test(p)) return 5;
    if (/\.(pdf|jpg|jpeg|png|webp|svg|zip|css|js|xml|json)$/i.test(p)) return -100;
    return 1;
  };
  return links
    .filter((u) => {
      const cleaned = u.replace(/\/$/, '');
      if (cleaned === rootNorm) return false;
      try {
        const parsed = new URL(u);
        if (parsed.search.length > 60) return false;
        return score(u) > 0;
      } catch {
        return false;
      }
    })
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

async function fetchPageSpeedData(url: string): Promise<PageSpeedData> {
  const apiKey = process.env.PAGESPEED_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      used: false,
      note: 'Google PageSpeed Insights API is not configured. Performance score uses server-measured response time, HTML payload size, compression, caching, and resource optimization signals.',
      mobilePerformance: null,
      desktopPerformance: null,
      accessibilityScore: null,
      seoScore: null,
      bestPracticesScore: null,
      lcpMs: null,
      inpMs: null,
      cls: null,
      fcpMs: null,
      totalByteWeight: null,
    };
  }

  try {
    const buildUrl = (strategy: 'mobile' | 'desktop') =>
      `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(
        url
      )}&strategy=${strategy}&category=performance&category=accessibility&category=seo&category=best-practices&key=${encodeURIComponent(
        apiKey
      )}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    const [mobileRes, desktopRes] = await Promise.all([
      fetch(buildUrl('mobile'), { signal: controller.signal }),
      fetch(buildUrl('desktop'), { signal: controller.signal }),
    ]);
    clearTimeout(timer);

    if (!mobileRes.ok) {
      return {
        configured: true,
        used: false,
        note: `PageSpeed Insights API returned status ${mobileRes.status}. Falling back to direct server-side performance checks.`,
        mobilePerformance: null,
        desktopPerformance: null,
        accessibilityScore: null,
        seoScore: null,
        bestPracticesScore: null,
        lcpMs: null,
        inpMs: null,
        cls: null,
        fcpMs: null,
        totalByteWeight: null,
      };
    }

    const mobileJson = (await mobileRes.json()) as {
      lighthouseResult?: {
        categories?: Record<string, { score?: number }>;
        audits?: Record<string, { numericValue?: number }>;
      };
    };
    const desktopJson = desktopRes.ok
      ? ((await desktopRes.json()) as {
          lighthouseResult?: {
            categories?: Record<string, { score?: number }>;
          };
        })
      : null;

    const cats = mobileJson.lighthouseResult?.categories ?? {};
    const audits = mobileJson.lighthouseResult?.audits ?? {};
    const toScore = (v: number | undefined) => (typeof v === 'number' ? Math.round(v * 100) : null);

    return {
      configured: true,
      used: true,
      note: 'Core Web Vitals and Lighthouse scores retrieved from Google PageSpeed Insights API.',
      mobilePerformance: toScore(cats.performance?.score),
      desktopPerformance: toScore(desktopJson?.lighthouseResult?.categories?.performance?.score),
      accessibilityScore: toScore(cats.accessibility?.score),
      seoScore: toScore(cats.seo?.score),
      bestPracticesScore: toScore(cats['best-practices']?.score),
      lcpMs: audits['largest-contentful-paint']?.numericValue ?? null,
      inpMs:
        audits['interaction-to-next-paint']?.numericValue ??
        audits['max-potential-fid']?.numericValue ??
        null,
      cls: audits['cumulative-layout-shift']?.numericValue ?? null,
      fcpMs: audits['first-contentful-paint']?.numericValue ?? null,
      totalByteWeight: audits['total-byte-weight']?.numericValue ?? null,
    };
  } catch {
    return {
      configured: true,
      used: false,
      note: 'PageSpeed Insights request timed out or could not be reached. Showing direct server-side signals instead.',
      mobilePerformance: null,
      desktopPerformance: null,
      accessibilityScore: null,
      seoScore: null,
      bestPracticesScore: null,
      lcpMs: null,
      inpMs: null,
      cls: null,
      fcpMs: null,
      totalByteWeight: null,
    };
  }
}

export async function crawlWebsite(rawUrl: string): Promise<CrawlResult> {
  const requested = normalizeAndParseUrl(rawUrl);
  const homeFetch = await safeFetch(requested.toString(), {
    timeoutMs: 12000,
    maxBytes: 2 * 1024 * 1024,
  });

  if (homeFetch.response.status >= 400) {
    throw new Error(
      `The website responded with HTTP ${homeFetch.response.status}. Ensure the URL is publicly accessible.`
    );
  }

  const contentType = homeFetch.response.headers.get('content-type') ?? '';
  if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
    throw new Error(`Expected an HTML webpage, but received "${contentType}".`);
  }

  const finalParsed = new URL(homeFetch.finalUrl);
  const origin = finalParsed.origin;
  const domain = finalParsed.hostname.replace(/^www\./, '');
  const httpsEnabled = finalParsed.protocol === 'https:';

  const homepage = parseHtmlPage(
    homeFetch.bodyText,
    homeFetch.finalUrl,
    homeFetch.response.status,
    homeFetch.elapsedMs,
    homeFetch.response.headers
  );

  // Fetch robots.txt and optional PageSpeed in parallel
  const [robotsResult, pageSpeed] = await Promise.all([
    safeFetch(`${origin}/robots.txt`, {
      timeoutMs: 5000,
      maxBytes: 256 * 1024,
      accept: 'text/plain,*/*',
    }).catch(() => null),
    fetchPageSpeedData(homeFetch.finalUrl),
  ]);

  let robotsTxtFound = false;
  let robotsTxtDisallowPaths: string[] = [];
  let robotsTxtSitemaps: string[] = [];

  if (robotsResult && robotsResult.response.status === 200 && robotsResult.bodyText.trim()) {
    const looksLikeHtml = /<!doctype html|<html/i.test(robotsResult.bodyText.slice(0, 200));
    if (!looksLikeHtml) {
      robotsTxtFound = true;
      const parsedRobots = parseRobotsTxt(robotsResult.bodyText);
      robotsTxtDisallowPaths = parsedRobots.disallow;
      robotsTxtSitemaps = parsedRobots.sitemaps;
    }
  }

  // Fetch sitemap.xml
  const sitemapCandidate = robotsTxtSitemaps[0] ?? `${origin}/sitemap.xml`;
  let sitemapFound = false;
  let sitemapUrlCount: number | null = null;
  try {
    const sitemapResult = await safeFetch(sitemapCandidate, {
      timeoutMs: 6000,
      maxBytes: 512 * 1024,
      accept: 'application/xml,text/xml,*/*',
    });
    if (
      sitemapResult.response.status === 200 &&
      /(<urlset|<sitemapindex)/i.test(sitemapResult.bodyText)
    ) {
      sitemapFound = true;
      sitemapUrlCount = extractSitemapCount(sitemapResult.bodyText);
    }
  } catch {
    sitemapFound = false;
  }

  // Crawl up to 4 internal pages, respecting robots.txt
  const candidates = pickPriorityInternalLinks(homepage.internalLinks, homeFetch.finalUrl, 4);
  const pages: CrawledPageSummary[] = [homepage.summary];
  const subpages: ParsedPageDetails[] = [];
  const redirectedLinks: Array<{ from: string; to: string; hops: number }> = [];
  if (homeFetch.redirectHops > 0) {
    redirectedLinks.push({
      from: requested.toString(),
      to: homeFetch.finalUrl,
      hops: homeFetch.redirectHops,
    });
  }

  await Promise.all(
    candidates.map(async (candidateUrl) => {
      const candidatePath = new URL(candidateUrl).pathname;
      if (isBlockedByRobots(candidatePath, robotsTxtDisallowPaths)) {
        pages.push({
          url: candidateUrl,
          statusCode: null,
          crawlState: 'Blocked',
          reason: 'Disallowed by robots.txt',
          title: '',
          titleLength: 0,
          metaDescription: '',
          metaDescriptionLength: 0,
          h1Count: 0,
          h1Text: '',
          wordCount: 0,
          imageCount: 0,
          missingAltCount: 0,
          internalLinkCount: 0,
          externalLinkCount: 0,
          canonical: '',
          metaRobots: '',
          schemaTypes: [],
          responseTimeMs: 0,
          htmlSizeBytes: 0,
        });
        return;
      }

      try {
        const res = await safeFetch(candidateUrl, { timeoutMs: 7000, maxBytes: 1.2 * 1024 * 1024 });
        if (res.redirectHops > 0) {
          redirectedLinks.push({ from: candidateUrl, to: res.finalUrl, hops: res.redirectHops });
        }
        if (res.response.status >= 400) {
          pages.push({
            url: candidateUrl,
            statusCode: res.response.status,
            crawlState: 'Failed',
            reason: `HTTP ${res.response.status}`,
            title: '',
            titleLength: 0,
            metaDescription: '',
            metaDescriptionLength: 0,
            h1Count: 0,
            h1Text: '',
            wordCount: 0,
            imageCount: 0,
            missingAltCount: 0,
            internalLinkCount: 0,
            externalLinkCount: 0,
            canonical: '',
            metaRobots: '',
            schemaTypes: [],
            responseTimeMs: res.elapsedMs,
            htmlSizeBytes: 0,
          });
          return;
        }
        const parsed = parseHtmlPage(
          res.bodyText,
          res.finalUrl,
          res.response.status,
          res.elapsedMs,
          res.response.headers
        );
        pages.push(parsed.summary);
        subpages.push(parsed);
      } catch (err) {
        pages.push({
          url: candidateUrl,
          statusCode: null,
          crawlState: 'Failed',
          reason: err instanceof Error ? err.message : 'Unable to fetch page',
          title: '',
          titleLength: 0,
          metaDescription: '',
          metaDescriptionLength: 0,
          h1Count: 0,
          h1Text: '',
          wordCount: 0,
          imageCount: 0,
          missingAltCount: 0,
          internalLinkCount: 0,
          externalLinkCount: 0,
          canonical: '',
          metaRobots: '',
          schemaTypes: [],
          responseTimeMs: 0,
          htmlSizeBytes: 0,
        });
      }
    })
  );

  // Sample up to 6 additional links (4 internal + 2 external) for broken link detection
  const alreadyChecked = new Set(pages.map((p) => p.url));
  const extraInternal = homepage.internalLinks.filter((u) => !alreadyChecked.has(u)).slice(0, 4);
  const extraExternal = homepage.externalLinks.slice(0, 2);
  const linksToProbe = [...extraInternal, ...extraExternal];
  const brokenLinks: Array<{ url: string; status: number | null; error?: string }> = [];

  for (const p of pages) {
    if (p.statusCode !== null && p.statusCode >= 400) {
      brokenLinks.push({ url: p.url, status: p.statusCode, error: `HTTP ${p.statusCode}` });
    }
  }

  await Promise.all(
    linksToProbe.map(async (linkUrl) => {
      try {
        const res = await safeFetch(linkUrl, {
          method: 'HEAD',
          timeoutMs: 4500,
          maxBytes: 1024,
        });
        if (res.response.status >= 400 && res.response.status !== 405 && res.response.status !== 403) {
          brokenLinks.push({ url: linkUrl, status: res.response.status });
        }
      } catch {
        // Do not mark transient firewall/timeout blocks as definitively broken unless HTTP status returned
      }
    })
  );

  // Duplicate title detection across crawled pages
  const titleCounts = new Map<string, number>();
  for (const page of pages) {
    if (page.crawlState === 'Crawled' && page.title) {
      const key = page.title.toLowerCase();
      titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
    }
  }
  const duplicateTitles = Array.from(titleCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([t]) => t);

  return {
    requestedUrl: requested.toString(),
    finalUrl: homeFetch.finalUrl,
    domain,
    httpsEnabled,
    homepage,
    pages,
    subpages,
    robotsTxtFound,
    robotsTxtDisallowPaths,
    robotsTxtSitemaps,
    sitemapFound,
    sitemapUrlCount,
    brokenLinks,
    redirectedLinks,
    duplicateTitles,
    pageSpeed,
  };
}

export async function crawlCompetitorSnapshot(rawUrl: string): Promise<{
  url: string;
  domain: string;
  crawlSuccess: boolean;
  error?: string;
  details?: ParsedPageDetails;
}> {
  const parsed = normalizeAndParseUrl(rawUrl);
  const domain = parsed.hostname.replace(/^www\./, '');
  try {
    const res = await safeFetch(parsed.toString(), { timeoutMs: 10000, maxBytes: 1.5 * 1024 * 1024 });
    if (res.response.status >= 400) {
      return {
        url: parsed.toString(),
        domain,
        crawlSuccess: false,
        error: `HTTP ${res.response.status}`,
      };
    }
    const details = parseHtmlPage(
      res.bodyText,
      res.finalUrl,
      res.response.status,
      res.elapsedMs,
      res.response.headers
    );
    return {
      url: res.finalUrl,
      domain: new URL(res.finalUrl).hostname.replace(/^www\./, ''),
      crawlSuccess: true,
      details,
    };
  } catch (err) {
    return {
      url: parsed.toString(),
      domain,
      crawlSuccess: false,
      error: err instanceof Error ? err.message : 'Could not fetch competitor site.',
    };
  }
}
