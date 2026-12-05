// TML-PLAN (M02): хичээлийн хуваарийн CRUD
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireDays, requireOneOf, requireString, requireTimeRange } from '../lib/validate.js';
import { conflict } from '../lib/errors.js';
import { findOwned } from '../lib/owned.js';
import { LESSON_KINDS, Lesson, expandLesson } from '../models/Lesson.js';
import { StudyBlock, slotOf } from '../models/StudyBlock.js';
import { DAY_NAMES, addDays, today, weekday } from '../services/dates.js';

export const path = '/api/lessons';
const router = Router();
router.use(requireAuth);

async function parseLesson(req, ignoreId) {
  const body = bodyOf(req);
  const input = {
    title: requireString(body, 'title', { label: 'Хичээлийн нэр', max: 60 }),
    kind: requireOneOf(body, 'kind', LESSON_KINDS, { label: 'Хэлбэр' }),
    room: requireString(body, 'room', { label: 'Анги танхим', max: 20 }),
    days: requireDays(body.days),
    ...requireTimeRange(body),
  };
  const others = await Lesson.find({ user: req.userId, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) });
  for (const day of input.days) {
    const clash = others.find((l) => l.days.includes(day) && input.start < l.end && l.start < input.end);
    if (clash) {
      throw conflict(`${DAY_NAMES[day]} гарагт «${clash.title}» (${clash.start}–${clash.end}) хичээлтэй давхцаж байна`, 'start');
    }
  }
  return input;
}

/** Ирэх 7 хоногт энэ хичээлтэй давхцах товлогдсон Study block-ийн тоо (анхааруулга). */
async function countClashBlocks(userId, { days, start, end }) {
  const from = today();
  const blocks = (await StudyBlock.find({ user: userId, status: 'scheduled' })).map(slotOf);
  return blocks.filter((b) => b.date >= from && b.date <= addDays(from, 6)
    && days.includes(weekday(b.date)) && start < b.end && b.start < end).length;
}

router.get('/', async (req, res) => {
  const lessons = await Lesson.find({ user: req.userId }).sort({ _id: 1 });
  res.status(200).json({ lessons: lessons.flatMap(expandLesson) });
});

router.post('/', async (req, res) => {
  const input = await parseLesson(req);
  const lesson = await Lesson.create({ ...input, user: req.userId });
  res.status(201).json({ lessons: expandLesson(lesson), clashBlocks: await countClashBlocks(req.userId, input) });
});

router.put('/:id', async (req, res) => {
  const lesson = await findOwned(Lesson, req.params.id, req.userId);
  const input = await parseLesson(req, lesson._id);
  lesson.set(input);
  await lesson.save();
  res.status(200).json({ lessons: expandLesson(lesson), clashBlocks: await countClashBlocks(req.userId, input) });
});

router.delete('/:id', async (req, res) => {
  const lesson = await findOwned(Lesson, req.params.id, req.userId);
  await lesson.deleteOne();
  res.status(204).end();
});

export default router;
