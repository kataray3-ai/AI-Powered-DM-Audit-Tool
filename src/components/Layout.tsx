import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Download,
  FileText,
  Globe,
  History,
  KeyRound,
  LayoutDashboard,
  Menu,
  SearchCheck,
  Settings,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AuditReport, NavSection } from '../types/audit';
import { formatShortDate } from './ui/StatusText';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  currentReport: AuditReport;
  onDownloadFullPdf: () => void;
  onStartNewAudit: () => void;
  children: ReactNode;
}

const BANNER_IMAGE_SRC = '/src/assets/images/audit_dark_banner_1798609777717.jpg';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'audit', label: 'Website Audit', icon: Globe },
  { id: 'seo', label: 'SEO Analysis', icon: SearchCheck },
  { id: 'content', label: 'Content Audit', icon: FileText },
  { id: 'keywords', label: 'Keyword Research', icon: KeyRound },
  { id: 'technical', label: 'Technical SEO', icon: Wrench },
  { id: 'ai-search', label: 'AI Search Optimization', icon: Bot },
  { id: 'competitors', label: 'Competitor Analysis', icon: Users },
  { id: 'history', label: 'Audit History', icon: History },
  { id: 'reports', label: 'Download Reports', icon: Download },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Layout({
  activeSection,
  onNavigate,
  currentReport,
  onDownloadFullPdf,
  onStartNewAudit,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);
  const [showPromoBanner, setShowPromoBanner] = useState(true);

  const activeLabel = NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Dashboard';

  const handleNav = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080D18] text-slate-100">
      {/* Top Promotional Announcement Banner */}
      {showPromoBanner && (
        <div
          role="region"
          aria-label="New AI audit features announcement"
          className="w-full bg-[#FACC15] text-slate-950 border-b border-yellow-300 relative z-40"
        >
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 text-xs sm:text-[13px]">
              <span className="inline-flex items-center gap-1.5 font-bold whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                New AI Audit Updates
              </span>
              <span className="hidden sm:inline text-slate-950/40" aria-hidden="true">
                |
              </span>
              <span className="font-medium text-slate-900">
                AEO &amp; GEO search readiness scoring, AI content generator studio, and seed
                keyword discovery are now live in every audit.
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('ai-search')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#FACC15] bg-slate-950 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Explore AEO &amp; GEO
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleNav('content')}
                className="hidden lg:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-slate-950 bg-yellow-300/80 hover:bg-yellow-300 border border-slate-950/20 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Try Content Studio
              </button>
              <button
                type="button"
                onClick={() => setShowPromoBanner(false)}
                aria-label="Dismiss promotional banner"
                className="p-1 text-slate-950/75 hover:text-slate-950 hover:bg-slate-950/10 rounded-md transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-w-0">
      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B1220] border-r border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-md bg-[#FACC15] text-slate-950 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-50">
              Marketing Audit
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-800/90 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#FACC15]' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 shrink-0">
          <div className="text-[11px] font-medium text-slate-400 mb-1">Active Website</div>
          <div className="text-xs font-semibold text-slate-100 font-mono truncate">
            {currentReport.domain}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {currentReport.isDemo ? 'Sample data' : `Audited ${formatShortDate(currentReport.auditedAt)}`}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-[#0B1220]/95 backdrop-blur border-b border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Audit Suite</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-50 truncate">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onStartNewAudit}
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              New Audit
            </button>
            <button
              type="button"
              onClick={onDownloadFullPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-[#FACC15] rounded-lg hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Download Full Audit Report</span>
              <span className="md:hidden">PDF Report</span>
            </button>
          </div>
        </header>

        {/* Top Full-Width Branded Banner */}
        <div className="relative overflow-hidden border-b border-slate-800 bg-gradient-to-r from-[#080D18] via-[#0F172A] to-[#17223B]">
          {!bannerImgError && (
            <img
              src={BANNER_IMAGE_SRC}
              alt="Abstract dark midnight navy architectural analytics background with subtle gold lines"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#080D18]/95 via-[#080D18]/80 to-[#080D18]/35"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="max-w-2xl space-y-1.5">
              <div className="text-xs font-medium text-[#FACC15] tracking-wide">
                AI-Powered Digital Marketing Audit Tool
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {currentReport.isDemo
                  ? 'Explore SEO, Content, Technical & AI Search Diagnostics'
                  : `Audit Snapshot · ${currentReport.domain}`}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentReport.isDemo
                  ? `Currently previewing sample data for ${currentReport.domain}. Enter any live website URL to generate verified findings and a downloadable PDF report.`
                  : `Overall health score: ${currentReport.overallScore}/100 · ${currentReport.crawlCoverage.pagesCrawled} page(s) crawled · ${currentReport.topIssues.filter((i) => i.priority === 'High').length} high-priority issue(s) identified.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onStartNewAudit}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors whitespace-nowrap"
              >
                {currentReport.isDemo ? 'Audit a Live Website' : 'Run Another Audit'}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleNav('reports')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-100 bg-slate-900/80 border border-slate-600/80 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Export Center
              </button>
            </div>
          </div>
        </div>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
        </div>
      </div>
    </div>
  );
}
