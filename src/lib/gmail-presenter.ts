import { GmailSummary, GmailThreadAssessment, GmailThreadSummary } from '../types/gmail';

export function formatGmailThread(thread: GmailThreadSummary | GmailThreadAssessment): string {
  const triage = 'triage' in thread ? ` | ${thread.triage}` : '';
  return `${thread.date} | ${thread.from} | ${thread.subject}${triage}`;
}

export function formatGmailSummary(summary: GmailSummary): string[] {
  const lines = [`Inbox summary: ${summary.total} thread(s), ${summary.urgentCount} urgent, ${summary.importantCount} important.`];
  for (const thread of summary.threads.slice(0, 5)) {
    lines.push(formatGmailThread(thread));
  }
  return lines;
}
