// L4-COMMIT-*, TML-COMMIT (M04)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireDays, requireOneOf, requireString, requireTimeRange } from '../lib/validate.js';
import { validationError } from '../lib/errors.js';
import { findOwned } from '../lib/owned.js';
import { COMMITMENT_TYPES, Commitment, serializeCommitment } from '../models/Commitment.js';
import { durationMin } from '../services/dates.js';

export const path = '/api/commitments';
const router = Router();
router.use(requireAuth);

/** Гэрээний хэлбэр {recurringPattern, timeSlot} болон хавтгай {days, start, end} хоёуланг дэмжинэ. */
function parseInput(body, current) {
  const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const input = {};
  if (!current || body.title !== undefined) input.title = requireString(body, 'title', { label: 'Гарчиг', max: 100 });
  if (!current || body.type !== undefined) input.type = requireOneOf(body, 'type', COMMITMENT_TYPES, { label: 'Төрөл' });

  if (body.timeSlot !== undefined) {
    if (!isObject(body.timeSlot)) throw validationError('timeSlot', 'Цагийн мэдээлэл буруу байна');
    input.timeSlot = requireTimeRange({ ...current?.timeSlot, ...body.timeSlot }, 'timeSlot.');
  } else if (!current || body.start !== undefined || body.end !== undefined) {
    input.timeSlot = requireTimeRange({ start: body.start ?? current?.timeSlot.start, end: body.end ?? current?.timeSlot.end });
  }

  const days = isObject(body.recurringPattern) ? body.recurringPattern.daysOfWeek : body.days;
  if (!current || days !== undefined || body.recurringPattern !== undefined) {
    input.recurringPattern = {
      daysOfWeek: requireDays(days, body.recurringPattern !== undefined ? 'recurringPattern.daysOfWeek' : 'days'),
    };
  }
  return input;
}

router.get('/', async (req, res) => {
  const commitments = (await Commitment.find({ user: req.userId }).sort({ _id: 1 })).map(serializeCommitment);
  const weeklyHours = Object.fromEntries(COMMITMENT_TYPES.map((type) => [
    type,
    Math.round((commitments.filter((c) => c.type === type)
      .reduce((total, c) => total + durationMin(c) * c.days.length, 0) / 60) * 10) / 10,
  ]));
  res.status(200).json({ commitments, weeklyHours });
});

router.post('/', async (req, res) => {
  const commitment = await Commitment.create({ ...parseInput(bodyOf(req)), user: req.userId });
  res.status(201).json({ commitment: serializeCommitment(commitment) });
});

router.patch('/:id', async (req, res) => {
  const commitment = await findOwned(Commitment, req.params.id, req.userId);
  const input = parseInput(bodyOf(req), serializeCommitment(commitment));
  if (Object.keys(input).length === 0) throw validationError('body', 'Өөрчлөх утга алга');
  commitment.set(input);
  await commitment.save();
  res.status(200).json({ commitment: serializeCommitment(commitment) });
});

router.delete('/:id', async (req, res) => {
  const commitment = await findOwned(Commitment, req.params.id, req.userId);
  await commitment.deleteOne();
  res.status(204).end();
});

export default router;
