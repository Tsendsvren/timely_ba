// TML-GPA (M05)
import { Schema, model, ref, options } from './base.js';

const schema = new Schema({
  user: ref('User'),
  semester: { type: Number, required: true, min: 1, max: 8 },
  gpa: { type: Number, required: true, min: 0, max: 4 },
  credits: { type: Number, required: true, min: 1, max: 40 },
}, options);
schema.index({ user: 1, semester: 1 }, { unique: true });

export const SemesterResult = model('SemesterResult', schema);
export const serializeSemester = (s) => ({ semester: s.semester, gpa: s.gpa, credits: s.credits });
