// TML-TIMER (M03)
import { Schema, model, ref, options } from './base.js';

const schema = new Schema({
  user: ref('User'),
  task: ref('Task'),
  block: ref('StudyBlock', false),
  date: { type: String, required: true },
  startedAt: { type: Date, required: true },
  endedAt: { type: Date },
  plannedMinutes: { type: Number, required: true, min: 1, max: 480 },
  minutes: { type: Number, default: 0, min: 0 },
  focusPointsEarned: { type: Number, default: 0, min: 0 },
  pointsEarned: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['running', 'stopped'], default: 'running' },
}, options);
// Нэг хэрэглэгчид зэрэг нэг л ажиллаж буй timer
schema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: 'running' } });
schema.index({ user: 1, date: 1 });

export const FocusSession = model('FocusSession', schema);

export const serializeSession = (s) => ({
  id: s.id, userId: String(s.user), taskId: String(s.task), blockId: s.block ? String(s.block) : null,
  date: s.date, startedAt: s.startedAt.toISOString(), endedAt: s.endedAt?.toISOString() ?? null,
  plannedMinutes: s.plannedMinutes, minutes: s.minutes,
  focusPointsEarned: s.focusPointsEarned, pointsEarned: s.pointsEarned, status: s.status,
});
