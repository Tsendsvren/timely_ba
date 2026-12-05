// frontend/src/lib/scheduler.js-ийн хуулбар (backend Docker context бие даасан байхын тулд). Хамт өөрчилнө.
import { addDays, toHHMM, toMin, weekday } from './dates.js';

export const DAY_START = 8 * 60;
export const DAY_END = 21 * 60;

// ctx: { lessons, commitments, blocks }
export function busyOn(date, ctx, ignoreId) {
  const wd = weekday(date);
  const out = [];
  (ctx.lessons || []).filter((l) => l.weekday === wd).forEach((l) => out.push([toMin(l.start), toMin(l.end)]));
  (ctx.commitments || []).filter((c) => c.days.includes(wd)).forEach((c) => out.push([toMin(c.start), toMin(c.end)]));
  (ctx.blocks || [])
    .filter((b) => b.date === date && b.id !== ignoreId && b.status !== 'missed')
    .forEach((b) => out.push([toMin(b.start), toMin(b.end)]));
  return out;
}

export function isFree(date, start, end, ctx, ignoreId) {
  const s = toMin(start);
  const e = toMin(end);
  return busyOn(date, ctx, ignoreId).every(([a, b]) => e <= a || s >= b);
}

export function findSlotOnDate(date, duration, ctx, ignoreId) {
  const busy = busyOn(date, ctx, ignoreId);
  for (let s = DAY_START; s + duration <= DAY_END; s += 30) {
    if (busy.every(([a, b]) => s + duration <= a || s >= b)) {
      return { date, start: toHHMM(s), end: toHHMM(s + duration) };
    }
  }
  return null;
}

export function blockDuration(task) {
  return Math.min(120, Math.max(15, Math.ceil(Number(task.estimatedMinutes) / 15) * 15));
}

export const SCORE_WEIGHTS = { deadline: 0.35, load: 0.25, time: 0.2, buffer: 0.2 };

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function deadlineScore(task, date) {
  if (!task.deadline) return { v: 1, why: 'deadline-гүй' };
  const left = daysBetween(date, task.deadline);
  if (left >= 3) return { v: 1, why: `deadline-аас ${left} өдрийн өмнө` };
  if (left === 2) return { v: 0.85, why: 'deadline-аас 2 өдрийн өмнө' };
  if (left === 1) return { v: 0.6, why: 'deadline-ийн өмнөх өдөр' };
  return { v: 0.3, why: 'deadline-ийн өдөр' };
}

function loadScore(busy, dur) {
  const day = DAY_END - DAY_START;
  const used = busy.reduce((t, [a, b]) => t + Math.max(0, Math.min(b, DAY_END) - Math.max(a, DAY_START)), 0) + dur;
  const ratio = used / day;
  const v = clamp01(1 - ratio);
  const why = ratio < 0.35 ? 'өдрийн ачаалал бага' : ratio < 0.6 ? 'өдрийн ачаалал дунд' : 'өдрийн ачаалал их';
  return { v, why };
}

function timeScore(start) {
  const h = start / 60;
  if (h >= 9 && h < 12) return { v: 1, why: 'өглөөний идэвхтэй цаг' };
  if (h >= 14 && h < 18) return { v: 0.9, why: 'үдээс хойших цаг' };
  if (h >= 12 && h < 14) return { v: 0.75, why: 'үдийн цайны цаг' };
  if (h < 9) return { v: 0.7, why: 'өглөө эрт' };
  if (h < 20) return { v: 0.7, why: 'оройн цаг' };
  return { v: 0.4, why: 'орой хоцуу' };
}

function bufferScore(busy, s, e) {
  const before = Math.min(s - DAY_START + 60, ...busy.filter(([, b]) => b <= s).map(([, b]) => s - b));
  const after = Math.min(DAY_END - e + 60, ...busy.filter(([a]) => a >= e).map(([a]) => a - e));
  const gap = Math.min(before, after);
  if (gap >= 30) return { v: 1, why: 'өмнө, хойно завсартай' };
  if (gap >= 15) return { v: 0.8, why: 'бага зэрэг завсартай' };
  return { v: 0.5, why: 'өөр хуваарьтай шууд залгаа' };
}

export function scoreSlot(task, { date, start, end }, ctx) {
  const s = toMin(start);
  const e = toMin(end);
  const busy = busyOn(date, ctx);
  const parts = {
    deadline: deadlineScore(task, date),
    load: loadScore(busy, e - s),
    time: timeScore(s),
    buffer: bufferScore(busy, s, e),
  };
  const score = Object.entries(SCORE_WEIGHTS).reduce((t, [k, w]) => t + w * parts[k].v, 0);
  return {
    score: Math.round(score * 100) / 100,
    parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, Math.round(p.v * 100) / 100])),
    reasons: Object.values(parts).map((p) => p.why),
  };
}

// Нэг өдрийн бүх сул цагийг үнэлээд хамгийн өндөр оноотойг буцаана (тэнцвэл эрт цаг)
function bestSlotOnDate(task, date, duration, ctx) {
  const busy = busyOn(date, ctx);
  let best = null;
  for (let s = DAY_START; s + duration <= DAY_END; s += 30) {
    if (!busy.every(([a, b]) => s + duration <= a || s >= b)) continue;
    const slot = { date, start: toHHMM(s), end: toHHMM(s + duration) };
    const scored = scoreSlot(task, slot, ctx);
    if (!best || scored.score > best.score) best = { ...slot, ...scored };
  }
  return best;
}

export function suggestSlots(task, ctx, { from, limit = 3 }) {
  const dur = blockDuration(task);
  const horizon = addDays(from, 6);
  const last = task.deadline && task.deadline < horizon ? task.deadline : horizon;
  const out = [];
  for (let i = 0, d = from; d <= last; i++, d = addDays(from, i)) {
    const slot = bestSlotOnDate(task, d, dur, ctx);
    if (slot) out.push({ ...slot, taskId: task.id });
  }
  return out
    .sort((a, b) => b.score - a.score || a.date.localeCompare(b.date))
    .slice(0, limit);
}
