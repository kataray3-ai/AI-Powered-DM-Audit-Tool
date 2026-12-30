import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AuditReport, KeywordSuggestion, ReportLead, TechnicalCheck } from '../types/audit';

function csvEscape(value: string | number | boolean): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerBlobDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(domain: string): string {
  return domain.replace(/[^a-z0-9.-]+/gi, '-').toLowerCase() || 'website';
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function scoreColor(score: number): [number, number, number] {
  if (score >= 90) return [22, 163, 74];
  if (score >= 75) return [37, 99, 235];
  if (score >= 50) return [217, 119, 6];
  return [220, 38, 38];
}

function priorityColor(priority: string): [number, number, number] {
  if (priority === 'High') return [220, 38, 38];
  if (priority === 'Medium') return [217, 119, 6];
  return [71, 85, 105];
}

export function exportKeywordsCsv(report: AuditReport, keywords: KeywordSuggestion[] = report.keywords) {
  const headers = [
    'Keyword',
    'Category',
    'Group',
    'Search Intent',
    'Suggested Target Page',
    'Competition Level',
    'Estimated Search Volume',
    'Priority',
    'Data Label',
    'Content Opportunity',
  ];
  const rows = keywords.map((kw) => [
    csvEscape(kw.keyword),
    csvEscape(kw.category),
    csvEscape(kw.group),
    csvEscape(kw.searchIntent),
    csvEscape(kw.suggestedTargetPage),
    csvEscape(kw.competitionLevel),
    csvEscape(kw.estimatedSearchVolume),
    csvEscape(kw.priority),
    csvEscape(kw.confidence),
    csvEscape(kw.contentOpportunity),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerBlobDownload(csv, `${safeSlug(report.domain)}-keywords.csv`, 'text/csv;charset=utf-8;');
}

export function exportTechnicalChecklistCsv(
  report: AuditReport,
  fixedMap: Record<string, boolean> = {},
  checks: TechnicalCheck[] = report.technicalChecks
) {
  const headers = [
    'Category',
    'Check Name',
    'Status',
    'Marked Fixed',
    'Priority',
    'Confidence',
    'Measured Value',
    'Explanation',
    'Impact',
    'Recommended Fix',
  ];
  const rows = checks.map((c) => [
    csvEscape(c.category),
    csvEscape(c.name),
    csvEscape(c.status),
    csvEscape(fixedMap[c.id] ? 'Yes' : 'No'),
    csvEscape(c.priority),
    csvEscape(c.confidence),
    csvEscape(c.measuredValue ?? ''),
    csvEscape(c.explanation),
    csvEscape(c.impact),
    csvEscape(c.recommendedFix),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerBlobDownload(csv, `${safeSlug(report.domain)}-technical-checklist.csv`, 'text/csv;charset=utf-8;');
}

export function exportLeadsCsv(leads: ReportLead[]) {
  const headers = ['Name', 'Email', 'Phone', 'Report', 'Domain', 'Submitted At'];
  const rows = leads.map((lead) => [
    csvEscape(lead.name),
    csvEscape(lead.email),
    csvEscape(lead.phone),
    csvEscape(lead.reportLabel),
    csvEscape(lead.domain),
    csvEscape(lead.submittedAt),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerBlobDownload(csv, 'report-download-leads.csv', 'text/csv;charset=utf-8;');
}

function addHeadersAndFooters(doc: jsPDF, report: AuditReport) {
  const totalPages = doc.getNumberOfPages();
  const auditDate = formatDateShort(report.auditedAt);

  for (let i = 2; i <= totalPages; i += 1) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Subtle header rule
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(14, 12, pageWidth - 14, 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('AI-Powered Digital Marketing Audit Tool', 14, 9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(report.domain, pageWidth - 14, 9.5, { align: 'right' });

    // Footer
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const demoNote = report.isDemo ? ' (Sample Data)' : '';
    doc.text(`${report.url}${demoNote} · Audited ${auditDate}`, 14, pageHeight - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }
}

function drawScoreBarChart(doc: jsPDF, report: AuditReport, startY: number): number {
  let y = startY;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Score Distribution Overview', 14, y);
  y += 7;

  const barMaxWidth = 105;
  for (const s of report.scores) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(s.shortLabel + (s.isProvisional ? ' *' : ''), 14, y + 3.5);

    doc.setFillColor(241, 245, 249);
    doc.roundedRect(52, y, barMaxWidth, 4.5, 1.5, 1.5, 'F');

    const [r, g, b] = scoreColor(s.score);
    doc.setFillColor(r, g, b);
    const fillW = Math.max(2, (s.score / 100) * barMaxWidth);
    doc.roundedRect(52, y, fillW, 4.5, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${s.score}/100  (${s.interpretation})`, 162, y + 3.5);
    y += 7.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('* Provisional score: excludes external integrations not connected (e.g., PageSpeed Insights or search-volume provider).', 14, y + 2);
  return y + 10;
}

function ensureSpace(doc: jsPDF, needed: number, currentY: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + needed > pageHeight - 18) {
    doc.addPage();
    return 20;
  }
  return currentY;
}

function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  const nextY = ensureSpace(doc, 18, y);
  doc.setFillColor(250, 204, 21);
  doc.rect(14, nextY - 3.5, 3, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 20, nextY + 1.5);
  return nextY + 8;
}

function drawCoverPage(doc: jsPDF, report: AuditReport, subtitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Top navy header block
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');

  // Yellow accent stripe
  doc.setFillColor(250, 204, 21);
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(250, 204, 21);
  doc.text('AI-POWERED DIGITAL MARKETING AUDIT TOOL', 18, 28);

  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  doc.text(subtitle, 18, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(203, 213, 225);
  doc.text(report.domain, 18, 60);
  doc.setFontSize(9.5);
  doc.text(`Audited URL: ${report.url}`, 18, 68);
  doc.text(`Audit Date: ${formatDateShort(report.auditedAt)}${report.isDemo ? ' · SAMPLE DEMO DATA' : ''}`, 18, 76);

  // Overall Health Score card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(18, 108, pageWidth - 36, 46, 3, 3, 'FD');

  const [sr, sg, sb] = scoreColor(report.overallScore);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(sr, sg, sb);
  doc.text(`${report.overallScore}`, 32, 134);
  doc.setFontSize(12);
  doc.setTextColor(100, 116, 139);
  doc.text('/ 100', 56, 134);

  const overallObj = report.scores.find((s) => s.id === 'overall');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`Overall Website Health: ${overallObj?.interpretation ?? ''}`, 80, 126);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const metaLines = doc.splitTextToSize(
    `Pages Crawled: ${report.crawlCoverage.pagesCrawled} · High Priority Issues: ${report.topIssues.filter((i) => i.priority === 'High').length} · HTTPS: ${report.crawlCoverage.httpsEnabled ? 'Active' : 'Missing'} · robots.txt: ${report.crawlCoverage.robotsTxtFound ? 'Found' : 'Missing'} · Sitemap: ${report.crawlCoverage.sitemapFound ? 'Found' : 'Missing'}`,
    pageWidth - 104
  );
  doc.text(metaLines, 80, 135);

  // Executive Summary preview on cover
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Executive Summary', 18, 172);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, pageWidth - 36);
  doc.text(summaryLines, 18, 180);

  // Score chart on lower half of cover
  drawScoreBarChart(doc, report, 212);

  if (report.isDemo) {
    doc.setFontSize(8.5);
    doc.setTextColor(217, 119, 6);
    doc.text('Note: This report contains illustrative sample demo data.', 18, pageHeight - 14);
  }
}

export function exportFullAuditPdf(
  report: AuditReport,
  fixedMap: Record<string, boolean> = {}
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCoverPage(doc, report, 'Comprehensive Audit Report');

  // Page 2: SEO Audit & On-Page Factors
  doc.addPage();
  let y = addSectionTitle(doc, 'On-Page SEO Analysis', 20);
  autoTable(doc, {
    startY: y,
    head: [['Parameter', 'Current Status', 'Score', 'Priority', 'Recommended Solution']],
    body: report.onPageFactors.map((f) => [
      f.parameter,
      f.currentStatus,
      `${f.score}/100`,
      f.priority,
      f.recommendedSolution,
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.textColor = priorityColor(String(data.cell.raw));
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });

  // Performance findings
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  y = addSectionTitle(doc, 'Website Performance Findings', y);
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value', 'Status', 'Source']],
    body: report.performanceMetrics.map((m) => [m.label, m.value, m.status, m.source]),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });

  // Content Audit
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  y = addSectionTitle(doc, 'Content Audit & Recommendations', y);
  const contentLines = doc.splitTextToSize(report.contentQualitySummary, 182);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(contentLines, 14, y);
  y += contentLines.length * 4 + 4;

  if (report.contentRecommendations.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Page Type', 'Content Gap', 'Recommended Heading', 'Target Keyword']],
      body: report.contentRecommendations.map((c) => [
        c.pageType,
        c.contentGap,
        c.recommendedHeading,
        c.targetKeyword,
      ]),
      styles: { fontSize: 7.3, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14, top: 16, bottom: 16 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Keyword Suggestions
  if (report.keywords.length > 0) {
    y = addSectionTitle(doc, 'Keyword Suggestions (AI Ideas — Not Verified Volume)', y);
    autoTable(doc, {
      startY: y,
      head: [['Keyword', 'Category', 'Intent', 'Target Page', 'Competition', 'Priority']],
      body: report.keywords.map((kw) => [
        kw.keyword,
        kw.category,
        kw.searchIntent,
        kw.suggestedTargetPage,
        kw.competitionLevel,
        kw.priority,
      ]),
      styles: { fontSize: 7.2, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14, top: 16, bottom: 16 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Technical SEO Checklist
  y = addSectionTitle(doc, 'Technical SEO Checklist', y);
  autoTable(doc, {
    startY: y,
    head: [['Category', 'Check', 'Status', 'Fixed', 'Priority', 'Recommended Fix']],
    body: report.technicalChecks.map((t) => [
      t.category,
      t.name,
      t.status,
      fixedMap[t.id] ? 'Yes' : 'No',
      t.priority,
      t.recommendedFix,
    ]),
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // AEO & GEO
  y = addSectionTitle(doc, `AI Search Optimization — AEO (${report.aiSearch.aeoScore}/100) & GEO (${report.aiSearch.geoScore}/100)`, y);
  autoTable(doc, {
    startY: y,
    head: [['Framework', 'Factor', 'Status', 'Score', 'Recommendation']],
    body: [
      ...report.aiSearch.aeoFactors.map((f) => ['AEO', f.label, f.status, `${f.score}/100`, f.recommendation]),
      ...report.aiSearch.geoFactors.map((f) => ['GEO', f.label, f.status, `${f.score}/100`, f.recommendation]),
    ],
    styles: { fontSize: 7.2, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // Competitor Analysis (if performed)
  if (report.competitors.length > 0) {
    y = addSectionTitle(doc, 'Competitor Comparison (Crawled Data Only)', y);
    autoTable(doc, {
      startY: y,
      head: [['Domain', 'Word Count', 'Title Len', 'Schema Types', 'FAQ', 'Strengths']],
      body: report.competitors.map((c) => [
        c.domain,
        c.crawlSuccess ? String(c.wordCount) : 'Unavailable',
        c.crawlSuccess ? String(c.titleLength) : '-',
        c.schemaTypes.join(', ') || 'None',
        c.hasFaq ? 'Yes' : 'No',
        c.strengths.slice(0, 2).join('; ') || c.error || '-',
      ]),
      styles: { fontSize: 7.2, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14, top: 16, bottom: 16 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Top 10 Priority Issues
  y = addSectionTitle(doc, 'Top 10 Issues to Fix First', y);
  autoTable(doc, {
    startY: y,
    head: [['#', 'Issue', 'Area', 'Priority', 'Difficulty', 'Recommended Fix']],
    body: report.topIssues.map((i) => [
      String(i.rank),
      i.title,
      i.area,
      i.priority,
      i.difficulty,
      i.fix,
    ]),
    styles: { fontSize: 7.3, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.textColor = priorityColor(String(data.cell.raw));
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // AI Recommendations
  if (report.recommendations.length > 0) {
    y = addSectionTitle(doc, 'AI-Generated Recommendations', y);
    autoTable(doc, {
      startY: y,
      head: [['Category', 'Issue', 'Priority', 'Difficulty', 'Solution & Benefit']],
      body: report.recommendations.map((r) => [
        r.category,
        r.issue,
        r.priority,
        r.difficulty,
        `${r.recommendedSolution} Benefit: ${r.expectedBenefit}`,
      ]),
      styles: { fontSize: 7.2, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14, top: 16, bottom: 16 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // 30-day roadmap
  y = addSectionTitle(doc, '30-Day SEO Improvement Roadmap', y);
  autoTable(doc, {
    startY: y,
    head: [['Timeline', 'Focus', 'Key Actions']],
    body: report.roadmap30Day.map((w) => [w.week, w.focus, w.tasks.join(' · ')]),
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // Final summary & methodology
  y = addSectionTitle(doc, 'Final Summary & Scoring Methodology', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const methodLines = doc.splitTextToSize(report.scoringMethodology, 182);
  doc.text(methodLines, 14, y);

  addHeadersAndFooters(doc, report);
  doc.save(`${safeSlug(report.domain)}-full-audit-report.pdf`);
}

export function exportSeoOnlyPdf(report: AuditReport) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCoverPage(doc, report, 'SEO & Performance Report');
  doc.addPage();
  let y = addSectionTitle(doc, 'On-Page SEO Factors', 20);
  autoTable(doc, {
    startY: y,
    head: [['Parameter', 'Current Status', 'Score', 'Priority', 'Recommended Solution']],
    body: report.onPageFactors.map((f) => [
      f.parameter,
      f.currentStatus,
      `${f.score}/100`,
      f.priority,
      f.recommendedSolution,
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  y = addSectionTitle(doc, 'SEO Performance Metrics', y);
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value', 'Status', 'Source', 'Detail']],
    body: report.performanceMetrics.map((m) => [m.label, m.value, m.status, m.source, m.detail]),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  addHeadersAndFooters(doc, report);
  doc.save(`${safeSlug(report.domain)}-seo-report.pdf`);
}

export function exportTechnicalChecklistPdf(report: AuditReport, fixedMap: Record<string, boolean> = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCoverPage(doc, report, 'Technical SEO Checklist');
  doc.addPage();
  const y = addSectionTitle(doc, 'Interactive Technical SEO Checklist', 20);
  autoTable(doc, {
    startY: y,
    head: [['Category', 'Check', 'Status', 'Fixed', 'Priority', 'Recommended Fix']],
    body: report.technicalChecks.map((t) => [
      t.category,
      t.name,
      t.status,
      fixedMap[t.id] ? 'Yes' : 'No',
      t.priority,
      t.recommendedFix,
    ]),
    styles: { fontSize: 7.3, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
  });
  addHeadersAndFooters(doc, report);
  doc.save(`${safeSlug(report.domain)}-technical-checklist.pdf`);
}
