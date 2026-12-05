import { Router } from 'express';
import {
  conflict,
  forbidden,
  notFound,
  validationError,
} from '../lib/errors.js';
import { bodyOf, requireNumber, requireString } from '../lib/validate.js';
import { requireUser } from '../lib/identity.js';
import {
  findGradeById,
  hasCourseForUser,
  insertGrade,
  listGradesForUser,
} from '../store/grades.js';
import { serializeGrade } from '../services/gradeCalc.js';

export const path = '/api/grades';
const router = Router();

function parseGradeBreakdown(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw validationError('gradeBreakdown', 'Онооны задаргаа шаардлагатай');
  }

  const parsed = {};
  for (const field of ['attendance', 'lab', 'quiz']) {
    parsed[field] =
      value[field] === undefined || value[field] === null || value[field] === ''
        ? 0
        : requireNumber(value, field, { label: field, min: 0, max: 100 });
  }

  parsed.exam =
    value.exam === undefined || value.exam === null || value.exam === ''
      ? null
      : requireNumber(value, 'exam', { label: 'exam', min: 0, max: 30 });

  if (parsed.attendance + parsed.lab + parsed.quiz > 70) {
    throw validationError(
      'gradeBreakdown',
      'Нийт задаргаа 70 оноо хэтэрсэн'
    );
  }

  for (const [field, max] of [
    ['attendance', 10],
    ['lab', 30],
    ['quiz', 30],
  ]) {
    if (parsed[field] > max) {
      throw validationError(field, `${field} оноо 0–${max} байна`);
    }
  }

  return parsed;
}

function parseCreateBody(req) {
  const body = bodyOf(req);
  const courseName = requireString(body, 'courseName', {
    label: 'Хичээлийн нэр',
    max: 100,
  });
  const credits = requireNumber(body, 'credits', {
    label: 'Кредит',
    min: 1,
    max: 10,
    integer: true,
  });
  const gradeBreakdown = parseGradeBreakdown(body.gradeBreakdown);
  const targetGPA =
    body.targetGPA === undefined
      ? undefined
      : requireNumber(body, 'targetGPA', {
          label: 'Зорилтот голч',
          min: 0,
          max: 4,
        });

  return { courseName, credits, gradeBreakdown, targetGPA };
}

router.get('/', requireUser, (req, res) => {
  const grades = listGradesForUser(req.userId).map(serializeGrade);
  res.status(200).json({ grades });
});

router.get('/:id', requireUser, (req, res) => {
  const grade = findGradeById(req.params.id);
  if (!grade) throw notFound();
  if (grade.userId !== req.userId) {
    throw forbidden('Бусдын мэдээлэлд хандах эрхгүй');
  }

  res.status(200).json({ grade: serializeGrade(grade) });
});

router.post('/', requireUser, (req, res) => {
  const input = parseCreateBody(req);
  if (hasCourseForUser(req.userId, input.courseName)) {
    throw conflict('Энэ хичээл бүртгэлтэй байна', 'courseName');
  }

  const grade = insertGrade({ userId: req.userId, ...input });
  res.status(201).json({ grade: serializeGrade(grade) });
});

export default router;
