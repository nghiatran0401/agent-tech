export type NotionProjectStatus = 'Backlog' | 'Ready' | 'In Progress' | 'Blocked' | 'Review' | 'Done';
export type NotionProjectArea = 'Slack' | 'Calendar' | 'Notion' | 'GitHub' | 'Infra' | 'Product';
export type NotionProjectPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface NotionProjectItemInput {
  title: string;
  status: NotionProjectStatus;
  area: NotionProjectArea;
  priority: NotionProjectPriority;
  owner?: string;
  plannedDate?: string;
  githubRef?: string;
  notes?: string;
}

export interface NotionDecisionInput {
  title: string;
  context: string;
  decision: string;
  consequence?: string;
  date?: string;
}

export interface NotionProgressInput {
  title: string;
  summary: string;
  githubRef?: string;
}
