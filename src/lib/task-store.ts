import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Task, CreateTaskInput, UpdateTaskInput } from '../types/task';

const dataDir = path.resolve(process.cwd(), '.data');
const tasksFile = path.join(dataDir, 'tasks.json');

function ensureStore() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(tasksFile)) fs.writeFileSync(tasksFile, '[]\n', 'utf8');
}

function readTasks(): Task[] {
  ensureStore();
  const raw = fs.readFileSync(tasksFile, 'utf8');
  return JSON.parse(raw) as Task[];
}

function writeTasks(tasks: Task[]) {
  ensureStore();
  fs.writeFileSync(tasksFile, JSON.stringify(tasks, null, 2) + '\n', 'utf8');
}

export function listTasks(): Task[] {
  return readTasks().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getTask(taskId: string): Task | undefined {
  return readTasks().find((task) => task.id === taskId);
}

export function createTask(input: CreateTaskInput): Task {
  const now = new Date().toISOString();
  const task: Task = {
    id: randomUUID(),
    title: input.title,
    description: input.description ?? '',
    source: input.source ?? 'manual',
    status: 'todo',
    priority: input.priority ?? 'medium',
    assignedAgent: input.assignedAgent ?? 'unassigned',
    createdAt: now,
    updatedAt: now,
  };

  const tasks = readTasks();
  tasks.push(task);
  writeTasks(tasks);
  return task;
}

export function updateTask(taskId: string, patch: UpdateTaskInput): Task | undefined {
  const tasks = readTasks();
  const index = tasks.findIndex((task) => task.id === taskId);
  if (index === -1) return undefined;

  const current = tasks[index];
  const updated: Task = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  tasks[index] = updated;
  writeTasks(tasks);
  return updated;
}
