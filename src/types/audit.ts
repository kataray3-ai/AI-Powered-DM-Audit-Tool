export type Priority = 'High' | 'Medium' | 'Low';
export type CheckStatus = 'Passed' | 'Warning' | 'Failed' | 'Not Tested';
export type DataConfidence = 'Verified' | 'Inferred' | 'AI Suggestion' | 'Unavailable';
export type TechnicalCategory = 'Accessibility & Indexing' | 'Website Performance' | 'Structured Data';

export type NavSection =
  | 'dashboard'
  | 'audit'
  | 'seo'
  | 'content'
  | 'keywords'
  | 'technical'
  | 'ai-search'
  | 'competitors'
  | 'history'
  | 'reports'
  | 'settings';

export type KeywordCategory =
  | 'Short-tail'
  | 'Long-tail'
  | 'Branded'
  | 'Non-branded'
  | 'Informational'
  | 'Navigational'
  | 'Commercial'
  | 'Transactional'
  | 'Local SEO';

export type KeywordGroup =
  | 'Primary'
  | 'Secondary'
  | 'Related'
  | 'Semantic'
  | 'Question-based'
  | 'Local'
  | 'Long-tail';

export type ContentPageType =
  | 'Homepage'
  | 'About Us'
  | 'Service Pages'
  | 'Product Pages'
  | 'Blog Articles'
  | 'Landing Pages'
  | 'FAQ Sections';

export type ContentGenType =
  | 'SEO title tags'
  | 'Meta descriptions'
  | 'H1 headings'
  | 'Blog topics'
  | 'Blog outlines'
  | 'FAQ questions'
  | 'Landing page content'
  | 'Service page content';

export interface ScoreBreakdownItem {
  id:
    | 'overall'
    | 'onPage'
    | 'technical'
    | 'content'
    | 'keywords'
    | 'performance'
    | 'aeo'
    | 'geo';
  label: string;
  shortLabel: string;
  score: number;
  maxScore: number;
  isProvisional: boolean;
  interpretation: 'Excellent' | 'Good' | 'Needs Improvement' | 'Poor';
  methodology: string;
  dataNote?: string;
}

export interface OnPageFactor {
  id: string;
  parameter: string;
  currentStatus: string;
  status: CheckStatus;
  score: number;
  issue: string;
  whyItMatters: string;
  recommendedSolution: string;
  priority: Priority;
  confidence: DataConfidence;
}

export interface PerformanceMetric {
  id: string;
  label: string;
  value: string;
  status: CheckStatus;
  source: string;
  detail: string;
}

export interface TechnicalCheck {
  id: string;
  category: TechnicalCategory;
  name: string;
  status: CheckStatus;
  explanation: string;
  impact: string;
  recommendedFix: string;
  priority: Priority;
  confidence: DataConfidence;
  measuredValue?: string;
}

export interface PriorityIssue {
  id: string;
  rank: number;
  title: string;
  area: string;
  priority: Priority;
  seoImpact: string;
  uxImpact: string;
  difficulty: 'Easy' | 'Moderate' | 'Complex';
  summary: string;
  fix: string;
}

export interface AIRecommendation {
  id: string;
  category: 'SEO' | 'Technical' | 'Content' | 'Keywords' | 'AEO' | 'GEO' | 'Strategy';
  issue: string;
  whyItMatters: string;
  recommendedSolution: string;
  stepByStep: string[];
  expectedBenefit: string;
  priority: Priority;
  difficulty: 'Easy' | 'Moderate' | 'Complex';
  confidence: DataConfidence;
}

export interface ContentPageRecommendation {
  pageType: ContentPageType;
  existingObservation: string;
  contentGap: string;
  suggestedImprovement: string;
  recommendedHeading: string;
  suggestedStructure: string[];
  targetKeyword: string;
  searchIntent: string;
  exampleContent: string;
}

export interface ContentMetrics {
  wordCount: number;
  paragraphCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  fleschReadingEase: number;
  readabilityLabel: string;
  headingCount: { h1: number; h2: number; h3: number };
  questionHeadingsCount: number;
  ctaSignals: string[];
  hasFaqContent: boolean;
  hasAuthorInfo: boolean;
  hasDateInfo: boolean;
  trustSignalsFound: string[];
  externalCitationCount: number;
}

export interface KeywordSuggestion {
  id: string;
  keyword: string;
  category: KeywordCategory;
  group: KeywordGroup;
  searchIntent: 'Informational' | 'Navigational' | 'Commercial' | 'Transactional';
  suggestedTargetPage: string;
  competitionLevel: 'Low' | 'Medium' | 'High';
  estimatedSearchVolume: string;
  priority: Priority;
  contentOpportunity: string;
  confidence: DataConfidence;
}

export interface AiSearchFactor {
  id: string;
  label: string;
  status: CheckStatus;
  score: number;
  finding: string;
  recommendation: string;
  confidence: DataConfidence;
}

export interface SuggestedFaq {
  question: string;
  answer: string;
  intent: string;
}

export interface AiSearchAnalysis {
  aeoScore: number;
  geoScore: number;
  readinessSummary: string;
  platformReadiness: Array<{
    platform: string;
    readiness: 'Strong' | 'Moderate' | 'Limited';
    note: string;
  }>;
  aeoFactors: AiSearchFactor[];
  geoFactors: AiSearchFactor[];
  gaps: string[];
  recommendations: string[];
  suggestedFaqs: SuggestedFaq[];
  suggestedSchemaMarkup: string;
  contentImprovements: string[];
  entityOpportunities: string[];
}

export interface CrawledPageSummary {
  url: string;
  statusCode: number | null;
  crawlState: 'Crawled' | 'Blocked' | 'Failed' | 'Skipped';
  reason?: string;
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescriptionLength: number;
  h1Count: number;
  h1Text: string;
  wordCount: number;
  imageCount: number;
  missingAltCount: number;
  internalLinkCount: number;
  externalLinkCount: number;
  canonical: string;
  metaRobots: string;
  schemaTypes: string[];
  responseTimeMs: number;
  htmlSizeBytes: number;
}

export interface CrawlCoverage {
  requestedUrl: string;
  finalUrl: string;
  domain: string;
  httpsEnabled: boolean;
  robotsTxtFound: boolean;
  robotsTxtBlockedPaths: number;
  sitemapFound: boolean;
  sitemapUrlCount: number | null;
  pagesCrawled: number;
  pagesBlocked: number;
  pagesFailed: number;
  duplicateTitles: string[];
  brokenLinks: Array<{ url: string; status: number | null; error?: string }>;
  redirectedLinks: Array<{ from: string; to: string; hops: number }>;
  pages: CrawledPageSummary[];
  pageSpeedConfigured: boolean;
  pageSpeedUsed: boolean;
  pageSpeedNote: string;
}

export interface ActionPlan {
  immediate: string[];
  shortTerm: string[];
  longTerm: string[];
}

export interface RoadmapWeek {
  week: string;
  focus: string;
  tasks: string[];
}

export interface CompetitorSnapshot {
  url: string;
  domain: string;
  crawlSuccess: boolean;
  error?: string;
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescriptionLength: number;
  h1Text: string;
  headingCount: number;
  wordCount: number;
  schemaTypes: string[];
  hasFaq: boolean;
  hasOgTags: boolean;
  hasCanonical: boolean;
  questionHeadings: number;
  responseTimeMs: number;
  strengths: string[];
  weaknesses: string[];
  contentOpportunities: string[];
  keywordOpportunities: string[];
  recommendations: string[];
}

export interface AuditReport {
  id: string;
  isDemo: boolean;
  url: string;
  domain: string;
  auditedAt: string;
  niche: string;
  businessSummary: string;
  executiveSummary: string;
  aiStatus: 'completed' | 'unavailable' | 'error' | 'demo';
  aiMessage?: string;
  overallScore: number;
  scores: ScoreBreakdownItem[];
  onPageFactors: OnPageFactor[];
  performanceMetrics: PerformanceMetric[];
  technicalChecks: TechnicalCheck[];
  contentMetrics: ContentMetrics;
  contentQualitySummary: string;
  contentRecommendations: ContentPageRecommendation[];
  keywords: KeywordSuggestion[];
  keywordProviderConnected: boolean;
  aiSearch: AiSearchAnalysis;
  topIssues: PriorityIssue[];
  recommendations: AIRecommendation[];
  actionPlan: ActionPlan;
  roadmap30Day: RoadmapWeek[];
  crawlCoverage: CrawlCoverage;
  competitors: CompetitorSnapshot[];
  extractedContext: {
    title: string;
    metaDescription: string;
    h1Text: string;
    sampleHeadings: string[];
    textExcerpt: string;
    schemaTypes: string[];
  };
  scoringMethodology: string;
}

export interface FixedChecksMap {
  [auditId: string]: {
    [checkId: string]: boolean;
  };
}

export interface AppCapabilities {
  geminiConfigured: boolean;
  pageSpeedConfigured: boolean;
  searchConsoleConnected: boolean;
  analyticsConnected: boolean;
  keywordProviderConnected: boolean;
}

export interface GeneratedContentResult {
  type: ContentGenType;
  targetKeyword: string;
  items: Array<{
    label: string;
    content: string;
    notes?: string;
  }>;
  note: string;
}

export interface ReportLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  reportLabel: string;
  domain: string;
  submittedAt: string;
}

export interface PendingDownloadRequest {
  label: string;
  domain: string;
  execute: () => void;
}
