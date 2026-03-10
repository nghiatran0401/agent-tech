import { createProjectItem } from './notion-service';
import { scheduleWorkBlock } from './scheduling-service';
import { PlanSliceInput } from '../types/planning';

export async function planSlice(input: PlanSliceInput) {
  const project = await createProjectItem({
    title: input.title,
    status: input.status,
    area: input.area,
    priority: input.priority,
    owner: input.owner,
    notes: input.notes,
    githubRef: input.githubRef,
    plannedDate: input.schedule?.from?.slice(0, 10),
  });

  const schedule = input.schedule
    ? await scheduleWorkBlock({
        summary: input.title,
        from: input.schedule.from,
        to: input.schedule.to,
        description: input.schedule.description || input.notes,
        eventColor: input.schedule.eventColor,
      })
    : { mode: 'skipped' as const };

  return { project, schedule };
}
