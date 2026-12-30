import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crawlCompetitorSnapshot, crawlWebsite } from './server/crawler.ts';
import {
  enrichCompetitorInsights,
  generateAuditEnrichment,
  generateSeedKeywords,
  generateSeoContent,
} from './server/gemini.ts';
import { buildBaselineAiSearch, runDeterministicAudit } from './server/scorer.ts';
import { checkRateLimit, normalizeAndParseUrl, sanitizeText } from './server/security.ts';
import type {
  AppCapabilities,
  AuditReport,
  CompetitorSnapshot,
  ContentGenType,
} from './src/types/audit.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CONTENT_TYPES = new Set<ContentGenType>([
  'SEO title tags',
  'Meta descriptions',
  'H1 headings',
  'Blog topics',
  'Blog outlines',
  'FAQ questions',
  'Landing page content',
  'Service page content',
]);

function clientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0]!.trim();
  }
  return req.socket.remoteAddress ?? 'local';
}

function getCapabilities(): AppCapabilities {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    pageSpeedConfigured: Boolean(process.env.PAGESPEED_API_KEY?.trim()),
    searchConsoleConnected: false,
    analyticsConnected: false,
    keywordProviderConnected: false,
  };
}

function buildBasicCompetitorSnapshot(
  url: string,
  domain: string,
  crawlSuccess: boolean,
  error?: string,
  details?: Awaited<ReturnType<typeof crawlCompetitorSnapshot>>['details']
): CompetitorSnapshot {
  if (!crawlSuccess || !details) {
    return {
      url,
      domain,
      crawlSuccess: false,
      error: error ?? 'Could not access this URL.',
      title: '',
      titleLength: 0,
      metaDescription: '',
      metaDescriptionLength: 0,
      h1Text: '',
      headingCount: 0,
      wordCount: 0,
      schemaTypes: [],
      hasFaq: false,
      hasOgTags: false,
      hasCanonical: false,
      questionHeadings: 0,
      responseTimeMs: 0,
      strengths: [],
      weaknesses: [],
      contentOpportunities: [],
      keywordOpportunities: [],
      recommendations: [],
    };
  }

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (details.title.length >= 35 && details.title.length <= 65) strengths.push('Optimal SEO title length');
  else weaknesses.push('Title tag length outside 35–65 character window');

  if (details.metaDescription.length >= 110 && details.metaDescription.length <= 165) {
    strengths.push('Well-sized meta description');
  } else if (!details.metaDescription) {
    weaknesses.push('Missing meta description');
  }

  if (details.schemaTypes.length > 0) strengths.push(`Structured data present (${details.schemaTypes.join(', ')})`);
  else weaknesses.push('No JSON-LD structured data detected');

  if (details.hasFaqContent) strengths.push('Includes FAQ / question content');
  else weaknesses.push('No FAQ section detected on homepage');

  if (details.wordCount >= 500) strengths.push(`Substantial homepage depth (${details.wordCount} words)`);
  else weaknesses.push(`Light homepage word count (${details.wordCount} words)`);

  return {
    url: details.finalUrl,
    domain,
    crawlSuccess: true,
    title: details.title,
    titleLength: details.title.length,
    metaDescription: details.metaDescription,
    metaDescriptionLength: details.metaDescription.length,
    h1Text: details.h1Texts[0] ?? '',
    headingCount: details.h1Texts.length + details.h2Texts.length + details.h3Texts.length,
    wordCount: details.wordCount,
    schemaTypes: details.schemaTypes,
    hasFaq: details.hasFaqContent,
    hasOgTags: Boolean(details.ogTags['og:title'] && details.ogTags['og:description']),
    hasCanonical: Boolean(details.canonical),
    questionHeadings: details.questionHeadings.length,
    responseTimeMs: details.summary.responseTimeMs,
    strengths,
    weaknesses,
    contentOpportunities: [],
    keywordOpportunities: [],
    recommendations: [],
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Capabilities endpoint (no secret values returned)
  app.get('/api/capabilities', (_req, res) => {
    res.json(getCapabilities());
  });

  // Full website audit
  app.post('/api/audit', async (req, res) => {
    const ip = clientIp(req);
    if (!checkRateLimit(`audit:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({
        error: 'Rate limit reached. Please wait a few minutes before running another audit.',
      });
      return;
    }

    const rawUrl = req.body?.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      res.status(400).json({ error: 'Please provide a valid website URL.' });
      return;
    }

    try {
      normalizeAndParseUrl(rawUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid URL.' });
      return;
    }

    try {
      const crawl = await crawlWebsite(rawUrl);
      const det = runDeterministicAudit(crawl);
      const baselineAiSearch = buildBaselineAiSearch(crawl.domain, det);
      const aiResult = await generateAuditEnrichment(crawl, det);

      const enrichment = aiResult.data;
      const aiSearch = enrichment
        ? {
            ...baselineAiSearch,
            suggestedFaqs: enrichment.suggestedFaqs,
            suggestedSchemaMarkup:
              enrichment.suggestedSchemaMarkup || baselineAiSearch.suggestedSchemaMarkup,
            contentImprovements:
              enrichment.aeoContentImprovements.length > 0
                ? enrichment.aeoContentImprovements
                : baselineAiSearch.contentImprovements,
            entityOpportunities:
              enrichment.entityOpportunities.length > 0
                ? enrichment.entityOpportunities
                : baselineAiSearch.entityOpportunities,
          }
        : baselineAiSearch;

      const report: AuditReport = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        isDemo: false,
        url: crawl.finalUrl,
        domain: crawl.domain,
        auditedAt: new Date().toISOString(),
        niche: enrichment?.niche || 'Not classified (AI unavailable)',
        businessSummary:
          enrichment?.businessSummary ||
          crawl.homepage.metaDescription ||
          `Homepage title: ${crawl.homepage.title || 'Untitled website'}.`,
        executiveSummary:
          enrichment?.executiveSummary ||
          `Completed a deterministic technical, on-page, content, and AI-search readiness audit of ${crawl.domain}. ${
            crawl.pages.filter((p) => p.crawlState === 'Crawled').length
          } page(s) were crawled and evaluated with an overall health score of ${det.overallScore}/100. ${
            aiResult.message ?? ''
          }`.trim(),
        aiStatus: aiResult.status,
        aiMessage: aiResult.message,
        overallScore: det.overallScore,
        scores: det.scores,
        onPageFactors: det.onPageFactors,
        performanceMetrics: det.performanceMetrics,
        technicalChecks: det.technicalChecks,
        contentMetrics: det.contentMetrics,
        contentQualitySummary:
          enrichment?.contentQualitySummary ||
          `Homepage contains ${det.contentMetrics.wordCount} words with a Flesch Reading Ease score of ${det.contentMetrics.fleschReadingEase}/100 (${det.contentMetrics.readabilityLabel}).`,
        contentRecommendations: enrichment?.contentRecommendations ?? [],
        keywords: enrichment?.keywords ?? [],
        keywordProviderConnected: false,
        aiSearch,
        topIssues: det.topIssues,
        recommendations: enrichment?.recommendations ?? [],
        actionPlan: det.actionPlan,
        roadmap30Day: enrichment?.roadmap30Day ?? [
          {
            week: 'Week 1',
            focus: 'Fix Critical On-Page & Indexing Issues',
            tasks: det.actionPlan.immediate.slice(0, 3),
          },
          {
            week: 'Week 2',
            focus: 'Technical Hygiene & Structured Data',
            tasks: det.actionPlan.shortTerm.slice(0, 3),
          },
          {
            week: 'Week 3',
            focus: 'Content Depth & FAQ Additions',
            tasks: ['Expand primary service/landing pages with direct answers and clear CTAs.', 'Add a concise buyer FAQ section addressing core objections.'],
          },
          {
            week: 'Week 4',
            focus: 'Review & Ongoing Measurement',
            tasks: ['Re-run this website audit to verify resolved issues.', 'Track impressions and Core Web Vitals after deploying updates.'],
          },
        ],
        crawlCoverage: {
          requestedUrl: crawl.requestedUrl,
          finalUrl: crawl.finalUrl,
          domain: crawl.domain,
          httpsEnabled: crawl.httpsEnabled,
          robotsTxtFound: crawl.robotsTxtFound,
          robotsTxtBlockedPaths: crawl.robotsTxtDisallowPaths.length,
          sitemapFound: crawl.sitemapFound,
          sitemapUrlCount: crawl.sitemapUrlCount,
          pagesCrawled: crawl.pages.filter((p) => p.crawlState === 'Crawled').length,
          pagesBlocked: crawl.pages.filter((p) => p.crawlState === 'Blocked').length,
          pagesFailed: crawl.pages.filter((p) => p.crawlState === 'Failed').length,
          duplicateTitles: crawl.duplicateTitles,
          brokenLinks: crawl.brokenLinks,
          redirectedLinks: crawl.redirectedLinks,
          pages: crawl.pages,
          pageSpeedConfigured: crawl.pageSpeed.configured,
          pageSpeedUsed: crawl.pageSpeed.used,
          pageSpeedNote: crawl.pageSpeed.note,
        },
        competitors: [],
        extractedContext: {
          title: crawl.homepage.title,
          metaDescription: crawl.homepage.metaDescription,
          h1Text: crawl.homepage.h1Texts[0] ?? '',
          sampleHeadings: [...crawl.homepage.h2Texts, ...crawl.homepage.h3Texts].slice(0, 10),
          textExcerpt: crawl.homepage.bodyText.slice(0, 1800),
          schemaTypes: crawl.homepage.schemaTypes,
        },
        scoringMethodology: det.scoringMethodology,
      };

      res.json(report);
    } catch (err) {
      res.status(422).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to audit this website. Please verify the URL is accessible.',
      });
    }
  });

  // Competitor analysis (up to 3 URLs)
  app.post('/api/competitors', async (req, res) => {
    const ip = clientIp(req);
    if (!checkRateLimit(`comp:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Rate limit reached. Please wait a few minutes and try again.' });
      return;
    }

    const rawUrls = Array.isArray(req.body?.urls) ? req.body.urls.slice(0, 3) : [];
    const cleanedUrls = rawUrls
      .map((u: unknown) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u: string) => u.length > 0);

    if (cleanedUrls.length === 0) {
      res.status(400).json({ error: 'Please enter at least one competitor URL.' });
      return;
    }

    const primary = req.body?.primary;

    try {
      const results = await Promise.all(cleanedUrls.map((u: string) => crawlCompetitorSnapshot(u)));
      const snapshots = results.map((r) =>
        buildBasicCompetitorSnapshot(r.url, r.domain, r.crawlSuccess, r.error, r.details)
      );

      const enriched = primary && typeof primary.domain === 'string'
        ? await enrichCompetitorInsights(
            {
              domain: sanitizeText(primary.domain, 120),
              title: sanitizeText(primary.title, 200),
              metaDescription: sanitizeText(primary.metaDescription, 300),
              h1Text: sanitizeText(primary.h1Text, 200),
              headings: Array.isArray(primary.headings)
                ? primary.headings.slice(0, 10).map((h: unknown) => sanitizeText(h, 120))
                : [],
              wordCount: Number(primary.wordCount) || 0,
              schemaTypes: Array.isArray(primary.schemaTypes)
                ? primary.schemaTypes.slice(0, 10).map((s: unknown) => sanitizeText(s, 60))
                : [],
            },
            snapshots
          )
        : snapshots;

      res.json({ competitors: enriched });
    } catch (err) {
      res.status(422).json({
        error: err instanceof Error ? err.message : 'Unable to analyze competitor websites.',
      });
    }
  });

  // Generate SEO-Optimized Content studio
  app.post('/api/content/generate', async (req, res) => {
    const ip = clientIp(req);
    if (!checkRateLimit(`gen:${ip}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Rate limit reached. Please wait a few minutes and try again.' });
      return;
    }

    const type = req.body?.type as ContentGenType;
    const targetKeyword = sanitizeText(req.body?.targetKeyword, 120);
    const domain = sanitizeText(req.body?.domain, 120);
    const context = sanitizeText(req.body?.context, 2400);
    const tone = sanitizeText(req.body?.tone, 80);

    if (!ALLOWED_CONTENT_TYPES.has(type)) {
      res.status(400).json({ error: 'Invalid content generation type selected.' });
      return;
    }
    if (!targetKeyword) {
      res.status(400).json({ error: 'Please enter a target keyword or topic.' });
      return;
    }

    try {
      const result = await generateSeoContent({ type, targetKeyword, domain, context, tone });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to generate content right now. Please try again later.',
      });
    }
  });

  // Seed keyword expansion
  app.post('/api/keywords/suggest', async (req, res) => {
    const ip = clientIp(req);
    if (!checkRateLimit(`kw:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Rate limit reached. Please wait a few minutes and try again.' });
      return;
    }

    const seedKeyword = sanitizeText(req.body?.seedKeyword, 120);
    const domain = sanitizeText(req.body?.domain, 120);
    const niche = sanitizeText(req.body?.niche, 120);
    const context = sanitizeText(req.body?.context, 1600);

    if (!seedKeyword) {
      res.status(400).json({ error: 'Please enter a seed keyword.' });
      return;
    }

    try {
      const keywords = await generateSeedKeywords({ seedKeyword, domain, niche, context });
      res.json({ keywords });
    } catch (err) {
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to generate keyword suggestions right now.',
      });
    }
  });

  // Serve frontend
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist/index.html'));
  if (!isProd || process.env.NODE_ENV === 'development') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
