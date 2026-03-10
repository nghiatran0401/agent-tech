import { addTaskNote, assignTask, changeTaskStatus } from './task-actions';
import { getTask } from './task-store';
import { addTaskEvent } from './task-events';

export function orchestrateTask(taskId: string) {
  const task = getTask(taskId);
  if (!task) return undefined;

  addTaskEvent(taskId, 'note_added', 'Alice reviewed the task and prepared execution routing.');

  if (task.assignedAgent === 'unassigned') {
    assignTask(taskId, 'bob');
  }

  changeTaskStatus(taskId, 'in_progress');
  addTaskNote(taskId, 'Bob started implementation work.');

  return getTask(taskId);
}

export function completeTask(taskId: string, summary: string) {
  const task = getTask(taskId);
  if (!task) return undefined;

  changeTaskStatus(taskId, 'review');
  addTaskNote(taskId, `Work summary: ${summary}`);
  changeTaskStatus(taskId, 'done');
  addTaskNote(taskId, 'Alice marked the task as done after review.');

  return getTask(taskId);
}
