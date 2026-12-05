// TML-PLAN, TML-DASH (M02), TML-RESCHED (M04)
import { Schema, model, ref, options } from './base.js';

export const BLOCK_STATUSES = ['suggested', 'scheduled', 'done', 'missed'];

const schema = new Schema({
  user: ref('User'),
  task: ref('Task'),
  start: { type: Date, required: true },
  end: { type: Date, required: true },
  status: { type: String, enum: BLOCK_STATUSES, default: 'suggested' },
}, options);
schema.index({ user: 1, start: 1 });

export const StudyBlock = model('StudyBlock', schema);

export const blockTimes = (date, start, end) => ({ start: new Date(`${date}T${start}:00Z`), end: new Date(`${date}T${end}:00Z`) });

export const serializeBlock = (b) => {
  const start = b.start.toISOString();
  const end = b.end.toISOString();
  return {
    id: b.id, userId: String(b.user), taskId: String(b.task),
    start: start.replace('.000Z', 'Z'), end: end.replace('.000Z', 'Z'), status: b.status,
  };
};

/** scheduler-ийн ашигладаг { date, start: "HH:mm", end } хэлбэр. */
export const slotOf = (b) => ({
  id: b.id, taskId: String(b.task), status: b.status,
  date: b.start.toISOString().slice(0, 10),
  start: b.start.toISOString().slice(11, 16),
  end: b.end.toISOString().slice(11, 16),
});
