export type IntakeSource = 'slack' | 'manual' | 'api';

export interface IntakeRequest {
  text: string;
  source: IntakeSource;
  actor?: string;
  channel?: string;
}

export interface IntakeResult {
  title: string;
  description: string;
  assignedAgent: 'alice' | 'bob' | 'research' | 'ops' | 'unassigned';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'todo' | 'triaged';
  source: string;
}
