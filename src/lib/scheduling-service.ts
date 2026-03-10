import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WorkBlockInput } from '../types/scheduling';

const execFileAsync = promisify(execFile);

function useMock() {
  return process.env.CALENDAR_SCHEDULING_MOCK === 'true';
}

export async function scheduleWorkBlock(input: WorkBlockInput) {
  if (useMock()) {
    return {
      mode: 'mock' as const,
      event: {
        id: `mock-${Date.now()}`,
        summary: input.summary,
        from: input.from,
        to: input.to,
        description: input.description,
        eventColor: input.eventColor,
      },
    };
  }

  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
  const args = ['calendar', 'create', calendarId, '--summary', input.summary, '--from', input.from, '--to', input.to];
  if (input.eventColor) args.push('--event-color', input.eventColor);
  if (process.env.GOG_ACCOUNT) args.push('--account', process.env.GOG_ACCOUNT);
  if (input.description) args.push('--description', input.description);

  const { stdout } = await execFileAsync(process.env.GOG_BIN || 'gog', args, { env: process.env, maxBuffer: 1024 * 1024 * 4 });
  return { mode: 'live' as const, output: stdout.trim() };
}
