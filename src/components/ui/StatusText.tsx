import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { CheckStatus, DataConfidence, Priority } from '../../types/audit';

export function StatusLabel({ status }: { status: CheckStatus }) {
  if (status === 'Passed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Passed
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Warning
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Not Tested
    </span>
  );
}

export function PriorityText({ priority }: { priority: Priority }) {
  const cls =
    priority === 'High'
      ? 'text-red-400 font-semibold'
      : priority === 'Medium'
      ? 'text-amber-400 font-semibold'
      : 'text-slate-300 font-medium';
  return <span className={`text-xs whitespace-nowrap ${cls}`}>{priority}</span>;
}

export function ConfidenceText({ confidence }: { confidence: DataConfidence }) {
  const cls =
    confidence === 'Verified'
      ? 'text-slate-300'
      : confidence === 'AI Suggestion'
      ? 'text-slate-400'
      : 'text-slate-500';
  return <span className={`text-[11px] font-medium whitespace-nowrap ${cls}`}>{confidence}</span>;
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function extractDomainPreview(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname.includes('.')) {
      return null;
    }
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
