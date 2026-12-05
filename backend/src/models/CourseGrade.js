// TML-GRADES (M05)
import { Schema, model, ref, options } from './base.js';

const schema = new Schema({
  user: ref('User'),
  courseName: { type: String, required: true, trim: true, maxlength: 100 },
  courseKey: { type: String, required: true }, // том/жижиг үсэг үл харгалзсан давхцал шалгах
  credits: { type: Number, required: true, min: 1, max: 10 },
  gradeBreakdown: {
    attendance: { type: Number, default: 0, min: 0, max: 10 },
    lab: { type: Number, default: 0, min: 0, max: 30 },
    quiz: { type: Number, default: 0, min: 0, max: 30 },
    exam: { type: Number, default: null, min: 0, max: 30 },
  },
  targetGPA: { type: Number, min: 0, max: 4 },
  examEnteredAt: { type: String },
}, options);
schema.index({ user: 1, courseKey: 1 }, { unique: true });

export const CourseGrade = model('CourseGrade', schema);
