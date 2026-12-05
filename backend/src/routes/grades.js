import { Router } from 'express';
import { validationError, conflict } from '../lib/errors.js';
import { bodyOf, requireNumber, requireString } from '../lib/validate.js';
import { findOwned } from '../lib/owned.js';
import { requireAuth } from '../middleware/auth.js';
import { CourseGrade } from '../models/CourseGrade.js';
import { calculateGrade, neededExam, serializeGrade } from '../services/gradeCalc.js';
import { today } from '../services/dates.js';

export const path = '/api/grades';
const router = Router();
router.use(requireAuth);

const empty = (v) => v === undefined || v === null || v === '';

function parseGradeBreakdown(value, current = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw validationError('gradeBreakdown', 'Онооны задаргаа шаардлагатай');
  }
  const merged = { ...current, ...value };
  const parsed = {};
  for (const field of ['attendance', 'lab', 'quiz']) {
    parsed[field] = empty(merged[field]) ? 0 : requireNumber(merged, field, { label: field, min: 0, max: 100 });
  }
  parsed.exam = empty(merged.exam) ? null : requireNumber(merged, 'exam', { label: 'exam', min: 0, max: 30 });
  if (parsed.attendance + parsed.lab + parsed.quiz > 70) {
    throw validationError('gradeBreakdown', 'Нийт задаргаа 70 оноо хэтэрсэн');
  }
  for (const [field, max] of [['attendance', 10], ['lab', 30], ['quiz', 30]]) {
    if (parsed[field] > max) throw validationError(field, `${field} оноо 0–${max} байна`);
  }
  return parsed;
}

const parseName = (body) => requireString(body, 'courseName', { label: 'Хичээлийн нэр', max: 100 });
const parseCredits = (body) => requireNumber(body, 'credits', { label: 'Кредит', min: 1, max: 10, integer: true });
const parseTarget = (body) => requireNumber(body, 'targetGPA', { label: 'Зорилтот голч', min: 0, max: 4 });
const duplicate = () => conflict('Энэ хичээл бүртгэлтэй байна', 'courseName');
const keyOf = (name) => name.toLocaleLowerCase();

router.get('/', async (req, res) => {
  const grades = await CourseGrade.find({ user: req.userId }).sort({ _id: 1 });
  res.status(200).json({ grades: grades.map(serializeGrade) });
});

router.get('/:id', async (req, res) => {
  res.status(200).json({ grade: serializeGrade(await findOwned(CourseGrade, req.params.id, req.userId)) });
});

router.post('/', async (req, res) => {
  const body = bodyOf(req);
  const input = {
    courseName: parseName(body),
    credits: parseCredits(body),
    gradeBreakdown: parseGradeBreakdown(body.gradeBreakdown),
    targetGPA: body.targetGPA === undefined ? undefined : parseTarget(body),
  };
  const courseKey = keyOf(input.courseName);
  if (await CourseGrade.exists({ user: req.userId, courseKey })) throw duplicate();
  const grade = await CourseGrade.create({ ...input, courseKey, user: req.userId });
  res.status(201).json({ grade: serializeGrade(grade) });
});

router.patch('/:id', async (req, res) => {
  const grade = await findOwned(CourseGrade, req.params.id, req.userId);
  const body = bodyOf(req);
  const patch = {};
  if (body.courseName !== undefined) {
    patch.courseName = parseName(body);
    patch.courseKey = keyOf(patch.courseName);
  }
  if (body.credits !== undefined) patch.credits = parseCredits(body);
  if (body.targetGPA !== undefined) patch.targetGPA = parseTarget(body);
  if (body.gradeBreakdown !== undefined) {
    const before = serializeGrade(grade).gradeBreakdown;
    patch.gradeBreakdown = parseGradeBreakdown(body.gradeBreakdown, before);
    if (patch.gradeBreakdown.exam !== null && patch.gradeBreakdown.exam !== before.exam) patch.examEnteredAt = today();
  }
  if (Object.keys(patch).length === 0) throw validationError('gradeBreakdown', 'Өөрчлөх утга алга');
  if (patch.courseKey && (await CourseGrade.exists({ user: req.userId, courseKey: patch.courseKey, _id: { $ne: grade._id } }))) {
    throw duplicate();
  }
  grade.set(patch);
  await grade.save();
  res.status(200).json({ grade: serializeGrade(grade) });
});

router.delete('/:id', async (req, res) => {
  const grade = await findOwned(CourseGrade, req.params.id, req.userId);
  await grade.deleteOne();
  res.status(204).end();
});

// Шалгалтын таамаглалаар тооцно, хадгалахгүй
router.post('/:id/what-if', async (req, res) => {
  const grade = await findOwned(CourseGrade, req.params.id, req.userId);
  const exam = requireNumber(bodyOf(req), 'exam', { label: 'Шалгалтын оноо', min: 0, max: 30 });
  const breakdown = { ...serializeGrade(grade).gradeBreakdown, exam };
  res.status(200).json({ ...calculateGrade(breakdown), needed: neededExam(breakdown) });
});

export default router;
