/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { DownloadLeadModal } from './components/ui/DownloadLeadModal';
import { AiSearchView } from './components/views/AiSearchView';
import { AuditHistoryView } from './components/views/AuditHistoryView';
import { CompetitorAnalysisView } from './components/views/CompetitorAnalysisView';
import { ContentAuditView } from './components/views/ContentAuditView';
import { DashboardView } from './components/views/DashboardView';
import { DownloadReportsView } from './components/views/DownloadReportsView';
import { KeywordResearchView } from './components/views/KeywordResearchView';
import { SeoAnalysisView } from './components/views/SeoAnalysisView';
import { SettingsView } from './components/views/SettingsView';
import { TechnicalSeoView } from './components/views/TechnicalSeoView';
import { WebsiteAuditView } from './components/views/WebsiteAuditView';
import { DEMO_AUDIT_REPORT } from './data/demoAudit';
import type {
  AppCapabilities,
  AuditReport,
  CompetitorSnapshot,
  FixedChecksMap,
  KeywordSuggestion,
  NavSection,
  PendingDownloadRequest,
  ReportLead,
} from './types/audit';
import { exportFullAuditPdf } from './utils/exporters';
import {
  clearAllLocalAuditData,
  deleteAuditFromHistory,
  loadAuditHistory,
  loadFixedChecks,
  loadReportLeads,
  saveAuditToHistory,
  saveFixedChecks,
  saveReportLead,
  updateAuditInHistory,
} from './utils/storage';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [history, setHistory] = useState<AuditReport[]>(() => loadAuditHistory());
  const [currentReport, setCurrentReport] = useState<AuditReport>(() => {
    const saved = loadAuditHistory();
    return saved[0] ?? DEMO_AUDIT_REPORT;
  });
  const [fixedChecks, setFixedChecks] = useState<FixedChecksMap>(() => loadFixedChecks());
  const [leads, setLeads] = useState<ReportLead[]>(() => loadReportLeads());
  const [pendingDownload, setPendingDownload] = useState<PendingDownloadRequest | null>(null);
  const [downloadToast, setDownloadToast] = useState('');
  const [capabilities, setCapabilities] = useState<AppCapabilities | null>(null);

  const [isAuditing, setIsAuditing] = useState(false);
  const [auditStage, setAuditStage] = useState(0);
  const [auditError, setAuditError] = useState('');
  const stageTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetch('/api/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setCapabilities(data as AppCapabilities);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (stageTimerRef.current !== null) {
        window.clearInterval(stageTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const stopStageTimer = () => {
    if (stageTimerRef.current !== null) {
      window.clearInterval(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  };

  const handleRunAudit = async (url: string) => {
    setActiveSection('audit');
    setIsAuditing(true);
    setAuditError('');
    setAuditStage(0);

    stopStageTimer();
    stageTimerRef.current = window.setInterval(() => {
      setAuditStage((prev) => (prev < 4 ? prev + 1 : prev));
    }, 1700);

    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      stopStageTimer();

      if (!res.ok) {
        setAuditError(
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to audit this website. Please verify the URL is accessible.'
        );
        return;
      }

      const newReport = data as AuditReport;
      setAuditStage(4);
      setCurrentReport(newReport);
      setHistory(saveAuditToHistory(newReport));
      setActiveSection('dashboard');
    } catch {
      stopStageTimer();
      setAuditError('Network error while connecting to the audit server. Please try again.');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleToggleFixed = (checkId: string) => {
    setFixedChecks((prev) => {
      const auditMap = { ...(prev[currentReport.id] ?? {}) };
      auditMap[checkId] = !auditMap[checkId];
      const next = { ...prev, [currentReport.id]: auditMap };
      saveFixedChecks(next);
      return next;
    });
  };

  const handleAddKeywords = (newKeywords: KeywordSuggestion[]) => {
    setCurrentReport((prev) => {
      const existingSet = new Set(prev.keywords.map((k) => k.keyword.toLowerCase()));
      const uniqueNew = newKeywords.filter((k) => !existingSet.has(k.keyword.toLowerCase()));
      const updated: AuditReport = {
        ...prev,
        keywords: [...uniqueNew, ...prev.keywords],
      };
      if (!prev.isDemo) {
        setHistory(updateAuditInHistory(updated));
      }
      return updated;
    });
  };

  const handleSaveCompetitors = (competitors: CompetitorSnapshot[]) => {
    setCurrentReport((prev) => {
      const updated: AuditReport = { ...prev, competitors };
      if (!prev.isDemo) {
        setHistory(updateAuditInHistory(updated));
      }
      return updated;
    });
  };

  const handleSelectAudit = (report: AuditReport) => {
    setCurrentReport(report);
    setActiveSection('dashboard');
  };

  const handleDeleteAudit = (auditId: string) => {
    const nextHistory = deleteAuditFromHistory(auditId);
    setHistory(nextHistory);
    if (currentReport.id === auditId) {
      setCurrentReport(nextHistory[0] ?? DEMO_AUDIT_REPORT);
    }
  };

  const handleRequestDownload = (request: PendingDownloadRequest) => {
    setPendingDownload(request);
  };

  const handleLeadSubmit = ({ name, email, phone }: { name: string; email: string; phone: string }) => {
    if (!pendingDownload) return;
    const req = pendingDownload;
    const newLead: ReportLead = {
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      email,
      phone,
      reportLabel: req.label,
      domain: req.domain,
      submittedAt: new Date().toISOString(),
    };
    setLeads(saveReportLead(newLead));
    setPendingDownload(null);
    req.execute();

    setDownloadToast(`Downloading ${req.label}…`);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setDownloadToast('');
    }, 4000);
  };

  const handleClearLocalData = () => {
    clearAllLocalAuditData();
    setHistory([]);
    setFixedChecks({});
    setLeads([]);
    setCurrentReport(DEMO_AUDIT_REPORT);
    setActiveSection('dashboard');
  };

  const activeFixedMap = fixedChecks[currentReport.id] ?? {};

  return (
    <>
      <Layout
        activeSection={activeSection}
        onNavigate={setActiveSection}
        currentReport={currentReport}
        onDownloadFullPdf={() =>
          handleRequestDownload({
            label: 'Complete Audit Report (PDF)',
            domain: currentReport.domain,
            execute: () => exportFullAuditPdf(currentReport, activeFixedMap),
          })
        }
        onStartNewAudit={() => setActiveSection('audit')}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            report={currentReport}
            onRunAudit={handleRunAudit}
            onNavigate={setActiveSection}
            isAuditing={isAuditing}
          />
        )}

        {activeSection === 'audit' && (
          <WebsiteAuditView
            report={currentReport}
            isAuditing={isAuditing}
            auditStage={auditStage}
            auditError={auditError}
            onRunAudit={handleRunAudit}
            onClearError={() => setAuditError('')}
          />
        )}

        {activeSection === 'seo' && (
          <SeoAnalysisView
            report={currentReport}
            onRequestDownload={handleRequestDownload}
          />
        )}

        {activeSection === 'content' && <ContentAuditView report={currentReport} />}

        {activeSection === 'keywords' && (
          <KeywordResearchView
            report={currentReport}
            onAddKeywords={handleAddKeywords}
            onRequestDownload={handleRequestDownload}
          />
        )}

        {activeSection === 'technical' && (
          <TechnicalSeoView
            report={currentReport}
            fixedMap={activeFixedMap}
            onToggleFixed={handleToggleFixed}
            onRequestDownload={handleRequestDownload}
          />
        )}

        {activeSection === 'ai-search' && <AiSearchView report={currentReport} />}

        {activeSection === 'competitors' && (
          <CompetitorAnalysisView
            report={currentReport}
            onSaveCompetitors={handleSaveCompetitors}
          />
        )}

        {activeSection === 'history' && (
          <AuditHistoryView
            history={history}
            activeAuditId={currentReport.id}
            fixedChecks={fixedChecks}
            onSelectAudit={handleSelectAudit}
            onDeleteAudit={handleDeleteAudit}
            onStartNewAudit={() => setActiveSection('audit')}
            onLoadDemo={() => {
              setCurrentReport(DEMO_AUDIT_REPORT);
              setActiveSection('dashboard');
            }}
            onRequestDownload={handleRequestDownload}
          />
        )}

        {activeSection === 'reports' && (
          <DownloadReportsView
            report={currentReport}
            fixedMap={activeFixedMap}
            onRequestDownload={handleRequestDownload}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsView
            capabilities={capabilities}
            historyCount={history.length}
            leads={leads}
            onClearLocalData={handleClearLocalData}
          />
        )}
      </Layout>

      <DownloadLeadModal
        request={pendingDownload}
        lastLead={leads[0]}
        onClose={() => setPendingDownload(null)}
        onSubmit={handleLeadSubmit}
      />

      {downloadToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 bg-[#0F172A] border border-emerald-700/70 rounded-lg shadow-xl text-xs font-semibold text-slate-100"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{downloadToast}</span>
        </div>
      )}
    </>
  );
}
