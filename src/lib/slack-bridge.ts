import { createTask, getTask } from './task-store';
import { intakeToTask } from './intake';
import { addTaskEvent } from './task-events';
import { formatSlackTaskCreated, taskRef } from './task-presenter';
import { isTaskLikeSlackMessage } from './slack-intent';
import { deriveSlackReplyTarget } from './slack-reply';
import { SlackTaskMessage, SlackTaskResponse } from '../types/slack';

export function createTaskFromSlackMessage(input: SlackTaskMessage): SlackTaskResponse {
  if (!isTaskLikeSlackMessage(input)) {
    return {
      reply: 'No task created. Message looks conversational, not task-like.',
      created: false,
      replyTarget: deriveSlackReplyTarget(input),
    };
  }
  const derived = intakeToTask({
    text: input.text,
    source: 'slack',
    actor: input.userId,
    channel: input.channelId,
  });
  if (input.threadTs) {
    derived.source = `${derived.source}|thread:${input.threadTs}`;
  }

  const task = createTask(derived);
  const saved = getTask(task.id)!;

  addTaskEvent(task.id, 'task_created', `Created from Slack message for ${input.botName ?? 'alice'}`);
  addTaskEvent(task.id, 'task_triaged', `Initial routing selected ${saved.assignedAgent}`);

  const reply = formatSlackTaskCreated(saved);

  return {
    reply,
    taskId: saved.id,
    taskRef: taskRef(saved),
    status: saved.status,
    assignedAgent: saved.assignedAgent,
    created: true,
    replyTarget: deriveSlackReplyTarget(input),
  };
}
