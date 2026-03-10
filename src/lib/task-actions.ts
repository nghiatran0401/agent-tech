import { getTask, updateTask } from './task-store';
import { addTaskEvent } from './task-events';
import { AgentId, TaskStatus } from '../types/task';

export function changeTaskStatus(taskId: string, status: TaskStatus) {
  const task = updateTask(taskId, { status });
  if (!task) return undefined;
  addTaskEvent(taskId, 'status_changed', `Status changed to ${status}`);
  return task;
}

export function assignTask(taskId: string, assignedAgent: AgentId) {
  const task = updateTask(taskId, { assignedAgent });
  if (!task) return undefined;
  addTaskEvent(taskId, 'agent_assigned', `Assigned to ${assignedAgent}`);
  return task;
}

export function addTaskNote(taskId: string, message: string) {
  const task = getTask(taskId);
  if (!task) return undefined;
  const event = addTaskEvent(taskId, 'note_added', message);
  return { task, event };
}
