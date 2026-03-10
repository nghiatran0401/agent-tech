import { planSlice } from './planning-service';
import { SlackTaskMessage, SlackTaskResponse } from '../types/slack';

function tomorrowBlock() {
  const base = new Date();
  const start = new Date(base);
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(11, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

export async function maybePlanSlackTask(input: SlackTaskMessage, response: SlackTaskResponse) {
  if (!response.created || !response.taskId) return undefined;

  const scheduleWanted = /tomorrow|schedule|plan|block/.test(input.text.toLowerCase());
  const schedule = scheduleWanted
    ? {
        ...tomorrowBlock(),
        description: `Planned from Slack request: ${input.text}`,
        eventColor: '9',
      }
    : undefined;

  const project = await planSlice({
    title: input.text,
    status: 'Ready',
    area: 'Product',
    priority: 'P1',
    owner: 'Alice',
    notes: `Created from Slack task ${response.taskRef || response.taskId}`,
    githubRef: 'main',
    schedule,
  });

  return {
    projectMode: project.project.mode,
    scheduled: project.schedule.mode !== 'skipped',
  };
}
