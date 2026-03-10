import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GmailSummary, GmailThreadAssessment, GmailThreadSummary } from '../types/gmail';

const execFileAsync = promisify(execFile);

function useMock() {
  return Boolean(process.env.GMAIL_MOCK_FILE);
}

function accountArg(args: string[]) {
  if (process.env.GOG_ACCOUNT) args.push('--account', process.env.GOG_ACCOUNT);
  return args;
}

function assessThread(thread: GmailThreadSummary): GmailThreadAssessment {
  const from = thread.from.toLowerCase();
  const subject = thread.subject.toLowerCase();
  const labels = thread.labels.map((x) => x.toLowerCase());
  const hay = `${subject} ${from} ${labels.join(' ')}`;
  const reasons: string[] = [];

  const newsletterLike = /substack|newsletter|digest|updates/.test(hay) || labels.includes('category_updates');
  const urgentKeywords = /urgent|asap|deadline|payment due|invoice|interview|action required|meeting today|tomorrow/.test(hay);
  const importantMarker = labels.includes('important');

  if (urgentKeywords && !newsletterLike) reasons.push('urgent-keywords');
  if (importantMarker && !newsletterLike) reasons.push('important-marker');
  if (/from:/.test(hay)) reasons.push('query-match');

  let triage: 'urgent' | 'important' | 'normal' = 'normal';
  if (reasons.includes('urgent-keywords')) triage = 'urgent';
  else if (reasons.includes('important-marker')) triage = 'important';
  else if (importantMarker && newsletterLike) triage = 'normal';

  return { ...thread, triage, reasons };
}

async function fetchMock(): Promise<GmailThreadSummary[]> {
  const file = process.env.GMAIL_MOCK_FILE!;
  return JSON.parse(fs.readFileSync(file, 'utf8')) as GmailThreadSummary[];
}

async function fetchGmailThreads(query: string, max = 10): Promise<GmailThreadSummary[]> {
  if (useMock()) return fetchMock();
  const args = accountArg(['gmail', 'search', query, '--max', String(max), '--json']);
  const { stdout } = await execFileAsync(process.env.GOG_BIN || 'gog', args, { env: process.env, maxBuffer: 1024 * 1024 * 4 });
  const payload = JSON.parse(stdout) as { threads?: GmailThreadSummary[] };
  return payload.threads || [];
}

export async function getInboxSummary(query = 'in:inbox newer_than:7d', max = 10): Promise<GmailSummary> {
  const threads = await fetchGmailThreads(query, max);
  const assessed = threads.map(assessThread);
  return {
    total: assessed.length,
    urgentCount: assessed.filter((x) => x.triage === 'urgent').length,
    importantCount: assessed.filter((x) => x.triage === 'important').length,
    threads: assessed,
  };
}

export async function getUrgentThreads(query = 'in:inbox newer_than:7d', max = 10): Promise<GmailThreadAssessment[]> {
  const threads = await fetchGmailThreads(query, max);
  return threads.map(assessThread).filter((x) => x.triage === 'urgent' || x.triage === 'important');
}

export async function searchInbox(query: string, max = 10): Promise<GmailThreadAssessment[]> {
  const threads = await fetchGmailThreads(query, max);
  return threads.map(assessThread);
}
