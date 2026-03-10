export type TaskStatus =
  | 'todo'
  | 'triaged'
  | 'in_progress'
  | 'review'
  | 'done'
  | 'blocked';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type AgentId = 'alice' | 'bob' | 'research' | 'ops' | 'unassigned';

export interface Task {
  id: string;
  title: string;
  description: string;
  source: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedAgent: AgentId;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  source?: string;
  priority?: TaskPriority;
  assignedAgent?: AgentId;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  source?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedAgent?: AgentId;
}
