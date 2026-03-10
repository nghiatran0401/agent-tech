export interface GmailThreadSummary {
  id: string;
  date: string;
  from: string;
  subject: string;
  labels: string[];
  messageCount: number;
}

export interface GmailSummary {
  total: number;
  urgentCount: number;
  importantCount: number;
  threads: GmailThreadSummary[];
}

export interface GmailThreadAssessment extends GmailThreadSummary {
  triage: 'urgent' | 'important' | 'normal';
  reasons: string[];
}
