// TML-TASK (M03), GET list — TML-PLAN (M02)
import { Schema, model, ref, options } from './base.js';

export const KINDS = ['assignment', 'lab', 'exam', 'quiz'];
export const PRIORITIES = ['high', 'med', 'low'];
export const TASK_STATUSES = ['pending', 'completed', 'rescheduled'];

const schema = new Schema({
  user: ref('User'),
  title: { type: String, required: true, trim: true, maxlength: 120 },
  course: { type: String, default: '', maxlength: 80 },
  kind: { type: String, enum: KINDS, default: 'assignment' },
  deadline: { type: Date, required: true },
  dateOnly: { type: Boolean, default: false }, // YYYY-MM-DD хэлбэрээр өгсөн эсэх
  priority: { type: String, enum: PRIORITIES, default: 'med' },
  estimatedMinutes: { type: Number, required: true, min: 1, max: 1440 },
  actualMinutes: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: TASK_STATUSES, default: 'pending' },
  notes: { type: String, default: '', maxlength: 500 },
  completedAt: { type: String },
}, options);
schema.index({ user: 1, deadline: 1 });
schema.index({ user: 1, status: 1 });

export const Task = model('Task', schema);

export const serializeTask = (t) => ({
  id: t.id,
  userId: String(t.user),
  title: t.title,
  course: t.course,
  kind: t.kind,
  deadline: t.dateOnly ? t.deadline.toISOString().slice(0, 10) : t.deadline.toISOString().replace('.000Z', 'Z'),
  priority: t.priority,
  estimatedMinutes: t.estimatedMinutes,
  actualMinutes: t.actualMinutes,
  status: t.status,
  notes: t.notes,
  ...(t.completedAt ? { completedAt: t.completedAt } : {}),
});
