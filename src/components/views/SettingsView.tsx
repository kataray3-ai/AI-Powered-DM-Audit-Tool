import { useState } from 'react';
import { CheckCircle2, Download, Info, Trash2 } from 'lucide-react';
import type { AppCapabilities, ReportLead } from '../../types/audit';
import { exportLeadsCsv } from '../../utils/exporters';

interface SettingsViewProps {
  capabilities: AppCapabilities | null;
  historyCount: number;
  leads: ReportLead[];
  onClearLocalData: () => void;
}

const SCORING_WEIGHTS = [
  { label: 'On-Page SEO Score', weight: '22%', note: 'Title, meta description, H1–H3, links, ALT text, canonicals, OG tags, duplicate titles' },
  { label: 'Technical SEO Score', weight: '20%', note: 'HTTPS, robots.txt, sitemap, indexability, broken links, redirects, headers, schema' },
  { label: 'Content Quality Score', weight: '16%', note: 'Word depth, Flesch reading ease, heading hierarchy, and CTA clarity' },
  { label: 'Website Performance Score', weight: '12%', note: 'PageSpeed Insights Core Web Vitals when configured, otherwise measured TTFB/HTML/compression proxy' },
  { label: 'Keyword Optimization Score', weight: '10%', note: 'Alignment of core title and H1 topic terms across body copy and metadata' },
  { label: 'AEO Score', weight: '10%', note: 'Question headings, direct answers, FAQ content/schema, structure, entity clarity' },
  { label: 'GEO Score', weight: '10%', note: 'Brand entity cues, trust links, author attribution, citations, content depth' },
];

export function SettingsView({ capabilities, historyCount, leads, onClearLocalData }: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const integrations = [
    {
      name: 'AI Analysis & Content Engine',
      connected: Boolean(capabilities?.geminiConfigured),
      detail: capabilities?.geminiConfigured
        ? 'Active server-side. Powers tailored executive summaries, content gaps, keyword ideas, SEO copy generation, and competitor insight synthesis.'
        : 'Not configured on the server. Deterministic HTML crawling, scoring, and technical checks continue to work without AI summaries.',
    },
    {
      name: 'Google PageSpeed Insights',
      connected: Boolean(capabilities?.pageSpeedConfigured),
      detail: capabilities?.pageSpeedConfigured
        ? 'Configured server-side. Collects verified Lighthouse mobile/desktop scores and Core Web Vitals (LCP, INP, CLS).'
        : 'Optional integration not configured (PAGESPEED_API_KEY). Audits show measured server fetch time, HTML document size, compression, and caching headers instead.',
    },
    {
      name: 'Google Search Console',
      connected: Boolean(capabilities?.searchConsoleConnected),
      detail: 'Not connected in this browser prototype. Verified clicks, impressions, and average positions are never fabricated.',
    },
    {
      name: 'Google Analytics 4',
      connected: Boolean(capabilities?.analyticsConnected),
      detail: 'Not connected in this browser prototype. Organic traffic estimates are omitted until connected to a live property.',
    },
    {
      name: 'Keyword Search-Volume Provider',
      connected: Boolean(capabilities?.keywordProviderConnected),
      detail: 'Not connected. Keyword Research results are explicitly labelled as AI suggestions without invented monthly search volumes.',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6">
        <h1 className="text-xl font-bold text-slate-50">Settings & Integrations</h1>
        <p className="text-xs text-slate-300 mt-1 max-w-2xl">
          View connected server capabilities, transparent scoring weights, and local browser data
          controls. All external service credentials remain strictly server-side.
        </p>
      </section>

      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">Data Provider Status</h2>
        </div>
        <div className="divide-y divide-slate-800/80">
          {integrations.map((item) => (
            <div key={item.name} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <div className="text-sm font-semibold text-slate-100">{item.name}</div>
                <p className="text-xs text-slate-400 leading-relaxed">{item.detail}</p>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
                  item.connected ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {item.connected ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {item.connected ? 'Connected' : 'Not Connected'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-50">Deterministic Scoring Weights</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            90–100 Excellent · 75–89 Good · 50–74 Needs Improvement · 0–49 Poor
          </p>
        </div>
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Score Category</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Weight</th>
                <th className="py-3 px-4">Evaluation Signals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {SCORING_WEIGHTS.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
                    {row.label}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#FACC15]">
                    {row.weight}
                  </td>
                  <td className="py-3 px-4 text-slate-300">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-[#0F172A] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-50">Report Download Leads</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {leads.length} submission{leads.length === 1 ? '' : 's'} captured via the report
              download form in this browser.
            </p>
          </div>
          {leads.length > 0 && (
            <button
              type="button"
              onClick={() => exportLeadsCsv(leads)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Leads CSV
            </button>
          )}
        </div>
        {leads.length === 0 ? (
          <div className="px-6 py-6 text-xs text-slate-400">
            No report download submissions yet. Details entered in the download popup form will
            appear here.
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B1220] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Report</th>
                  <th className="py-3 px-4">Domain</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {leads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
                      {lead.name}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{lead.email}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {lead.phone}
                    </td>
                    <td className="py-3 px-4 text-slate-300">{lead.reportLabel}</td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {lead.domain}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {new Date(lead.submittedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-50">Local Browser Storage</h2>
          <p className="text-xs text-slate-300 mt-1">
            {historyCount} saved audit{historyCount === 1 ? '' : 's'}, {leads.length} download
            lead{leads.length === 1 ? '' : 's'}, and checklist progress are stored in this
            browser’s local storage. For production multi-user use, connect a database and
            authentication layer.
          </p>
        </div>
        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-400 bg-slate-900 border border-red-900/70 hover:bg-red-950/60 rounded-lg whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Saved History
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClearLocalData();
                setConfirmClear(false);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap"
            >
              Confirm Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
