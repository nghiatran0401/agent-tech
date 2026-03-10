import { Task } from '../types/task';

export function taskRef(task: Task): string {
  return task.id.slice(0, 8);
}

export function formatTaskSummary(task: Task): string {
  return [
    `task:${taskRef(task)}`,
    `status:${task.status}`,
    `agent:${task.assignedAgent}`,
    `priority:${task.priority}`,
    `title:${task.title}`,
  ].join(' | ');
}

export function formatSlackTaskCreated(task: Task): string {
  return `Created ${formatTaskSummary(task)}`;
}

export function formatSlackTaskUpdated(task: Task): string {
  return `Updated ${formatTaskSummary(task)}`;
}
