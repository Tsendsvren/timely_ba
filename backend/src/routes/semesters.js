// TML-GPA (M05)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireNumber } from '../lib/validate.js';
import { validationError } from '../lib/errors.js';
import { SemesterResult, serializeSemester } from '../models/SemesterResult.js';
import { currentGPA } from '../services/gpaCalc.js';

export const path = '/api/semesters';
const router = Router();
router.use(requireAuth);

const list = async (userId) => (await SemesterResult.find({ user: userId }).sort({ semester: 1 })).map(serializeSemester);

function requireSemester(raw) {
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || n < 1 || n > 8) throw validationError('semester', 'Улирал 1–8 байна');
  return n;
}

router.get('/', async (req, res) => {
  const semesters = await list(req.userId);
  res.status(200).json({ semesters, currentGPA: currentGPA(semesters).gpa });
});

router.put('/:n', async (req, res) => {
  const semester = requireSemester(req.params.n);
  const body = bodyOf(req);
  const gpa = requireNumber(body, 'gpa', { label: 'Голч', min: 0, max: 4 });
  const credits = requireNumber(body, 'credits', { label: 'Кредит', min: 1, max: 40, integer: true });
  const saved = await SemesterResult.findOneAndUpdate(
    { user: req.userId, semester },
    { gpa, credits },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  res.status(200).json({ semester: serializeSemester(saved), currentGPA: currentGPA(await list(req.userId)).gpa });
});

router.delete('/:n', async (req, res) => {
  await SemesterResult.deleteOne({ user: req.userId, semester: requireSemester(req.params.n) });
  res.status(204).end();
});

export default router;
