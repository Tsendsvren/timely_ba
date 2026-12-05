// TML-PLAN (M02): хичээлийн хуваарь. Нэг document = нэг хичээл (олон гараг).
import { Schema, model, ref, options } from './base.js';

export const LESSON_KINDS = ['lecture', 'seminar', 'lab', 'practice'];

const schema = new Schema({
  user: ref('User'),
  title: { type: String, required: true, trim: true, maxlength: 60 },
  kind: { type: String, enum: LESSON_KINDS, required: true },
  room: { type: String, required: true, trim: true, maxlength: 20 },
  days: { type: [Number], required: true },
  start: { type: String, required: true },
  end: { type: String, required: true },
}, options);
schema.index({ user: 1 });

export const Lesson = model('Lesson', schema);

/** Гараг бүрээр задлана (frontend-ийн хэлбэр): group = document id. */
export const expandLesson = (l) => l.days.map((weekday) => ({
  id: `${l.id}-${weekday}`, group: l.id, userId: String(l.user),
  weekday, start: l.start, end: l.end, title: l.title, kind: l.kind, room: l.room,
}));
