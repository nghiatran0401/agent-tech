export interface PlanSliceInput {
  title: string;
  status: 'Backlog' | 'Ready' | 'In Progress' | 'Blocked' | 'Review' | 'Done';
  area: 'Slack' | 'Calendar' | 'Notion' | 'GitHub' | 'Infra' | 'Product';
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  owner?: string;
  notes?: string;
  githubRef?: string;
  schedule?: {
    from: string;
    to: string;
    description?: string;
    eventColor?: string;
  };
}
