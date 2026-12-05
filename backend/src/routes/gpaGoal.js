// TML-GPA (M05)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireNumber } from '../lib/validate.js';
import { SemesterResult, serializeSemester } from '../models/SemesterResult.js';
import { requiredAverage } from '../services/gpaCalc.js';

export const path = '/api/gpa-goal';
const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const target = req.query.target === undefined
    ? req.user.gpaTarget
    : requireNumber(req.query, 'target', { label: 'Зорилтот голч', min: 0, max: 4 });
  const semesters = (await SemesterResult.find({ user: req.userId })).map(serializeSemester);
  const r = requiredAverage(semesters, target);
  res.status(200).json({ currentGPA: r.gpa, remainingSemesters: r.remaining, requiredAverage: r.required, feasible: r.feasible });
});

export default router;
