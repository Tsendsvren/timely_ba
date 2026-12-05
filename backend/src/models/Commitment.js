// TML-COMMIT (M04)
import { Schema, model, ref, options } from './base.js';

export const COMMITMENT_TYPES = ['job', 'club', 'habit'];

const schema = new Schema({
  user: ref('User'),
  title: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: COMMITMENT_TYPES, required: true },
  recurringPattern: { daysOfWeek: { type: [Number], required: true } },
  timeSlot: { start: { type: String, required: true }, end: { type: String, required: true } },
}, options);
schema.index({ user: 1 });

export const Commitment = model('Commitment', schema);

export const serializeCommitment = (c) => {
  const days = [...c.recurringPattern.daysOfWeek];
  const { start, end } = c.timeSlot;
  return {
    id: c.id, userId: String(c.user), title: c.title, type: c.type,
    recurringPattern: { daysOfWeek: days }, timeSlot: { start, end }, days, start, end,
  };
};
