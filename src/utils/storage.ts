import type { AuditReport, FixedChecksMap, ReportLead } from '../types/audit';

const HISTORY_KEY = 'dmat_audit_history_v1';
const FIXED_CHECKS_KEY = 'dmat_fixed_checks_v1';
const LEADS_KEY = 'dmat_report_leads_v1';
const MAX_HISTORY = 25;
const MAX_LEADS = 100;

export function loadAuditHistory(): AuditReport[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuditReport[]) : [];
  } catch {
    return [];
  }
}

export function saveAuditToHistory(report: AuditReport): AuditReport[] {
  const existing = loadAuditHistory().filter((item) => item.id !== report.id);
  const next = [report, ...existing].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Storage full or disabled; keep graceful fallback
  }
  return next;
}

export function updateAuditInHistory(report: AuditReport): AuditReport[] {
  const existing = loadAuditHistory();
  const idx = existing.findIndex((item) => item.id === report.id);
  const next =
    idx >= 0
      ? existing.map((item, i) => (i === idx ? report : item))
      : [report, ...existing].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function deleteAuditFromHistory(auditId: string): AuditReport[] {
  const next = loadAuditHistory().filter((item) => item.id !== auditId);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function loadFixedChecks(): FixedChecksMap {
  try {
    const raw = window.localStorage.getItem(FIXED_CHECKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as FixedChecksMap) : {};
  } catch {
    return {};
  }
}

export function saveFixedChecks(map: FixedChecksMap): void {
  try {
    window.localStorage.setItem(FIXED_CHECKS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadReportLeads(): ReportLead[] {
  try {
    const raw = window.localStorage.getItem(LEADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReportLead[]) : [];
  } catch {
    return [];
  }
}

export function saveReportLead(lead: ReportLead): ReportLead[] {
  const next = [lead, ...loadReportLeads()].slice(0, MAX_LEADS);
  try {
    window.localStorage.setItem(LEADS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearAllLocalAuditData(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
    window.localStorage.removeItem(FIXED_CHECKS_KEY);
    window.localStorage.removeItem(LEADS_KEY);
  } catch {
    // Ignore
  }
}
