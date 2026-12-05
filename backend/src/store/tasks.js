import { registerStore } from './registry.js';

// Санах ойн Task store (Лаб 4). MongoDB-д Лаб 5 дээр шилжинэ.
// M03 (L4-TASK-CREATE/DETAIL): insertTask, findTaskById, nextTaskId
// M02 (L4-TASK-LIST): listTasksByUser, TASK_STATUSES
export const TASK_STATUSES = ['pending', 'completed', 'rescheduled'];

let tasks = new Map();
let seq = 0;

// Тест бүрийн өмнө санах ойн өгөгдлийг цэвэрлэх
registerStore(() => {
  tasks = new Map();
  seq = 0;
});

export const nextTaskId = () => `T${String(++seq).padStart(2, '0')}`;

export const insertTask = (task) => {
  const record = {
    kind: 'assignment',
    priority: 'med',
    actualMinutes: 0,
    status: 'pending',
    ...task,
    id: task.id ?? nextTaskId(),
  };
  tasks.set(record.id, record);
  return record;
};

export const findTaskById = (id) => tasks.get(id) ?? null;

export const countTasks = () => tasks.size;

/**
 * L4-TASK-LIST (M02): хэрэглэгчийн task-уудыг шүүж, deadline-аар өсөхөөр
 * эрэмбэлээд хуудаслана.
 * @param {string} userId
 * @param {{status?: string, from?: string, to?: string, page?: number, limit?: number}} q
 */
export function listTasksByUser(userId, { status, from, to, page = 1, limit = 20 } = {}) {
  const fromMs = from ? Date.parse(from) : -Infinity;
  // to өдрийг бүхэлд нь оруулна (23:59:59.999)
  const toMs = to ? Date.parse(to) + 24 * 60 * 60 * 1000 - 1 : Infinity;

  const filtered = [...tasks.values()]
    .filter((t) => t.userId === userId)
    .filter((t) => !status || t.status === status)
    .filter((t) => {
      const d = Date.parse(t.deadline);
      return d >= fromMs && d <= toMs;
    })
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline) || a.id.localeCompare(b.id));

  const start = (page - 1) * limit;
  return { items: filtered.slice(start, start + limit), total: filtered.length };
}
