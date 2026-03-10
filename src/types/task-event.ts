export type TaskEventType =
  | 'task_created'
  | 'task_triaged'
  | 'status_changed'
  | 'agent_assigned'
  | 'note_added';

export interface TaskEvent {
  id: string;
  taskId: string;
  type: TaskEventType;
  message: string;
  createdAt: string;
}
