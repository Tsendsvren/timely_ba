// TML-PLAN (M02)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireDate } from '../lib/validate.js';
import { StudyBlock, blockTimes, serializeBlock, slotOf } from '../models/StudyBlock.js';
import { Task } from '../models/Task.js';
import { scheduleContext } from '../services/schedule.js';
import { findSlotOnDate, suggestSlots } from '../services/scheduler.js';
import { addDays, durationMin, today, weekStart, weekday } from '../services/dates.js';

export const path = '/api/planner';
const router = Router();
router.use(requireAuth);

const weekOf = (source) => (source.weekStart === undefined
  ? weekStart(today())
  : weekStart(requireDate(source, 'weekStart', { label: 'weekStart' })));

router.get('/', async (req, res) => {
  const start = weekOf(req.query);
  const [ctx, blocks, tasks] = await Promise.all([
    scheduleContext(req.userId),
    StudyBlock.find({ user: req.userId }).sort({ start: 1 }),
    Task.find({ user: req.userId, status: { $ne: 'completed' } }).sort({ deadline: 1 }),
  ]);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      blocks: blocks.filter((b) => b.start.toISOString().slice(0, 10) === date).map(serializeBlock),
      busy: [
        ...ctx.lessons.filter((l) => l.weekday === weekday(date)).map((l) => ({ kind: 'lesson', title: l.title, start: l.start, end: l.end })),
        ...ctx.commitments.filter((c) => c.days.includes(weekday(date))).map((c) => ({ kind: 'commitment', title: c.title, start: c.start, end: c.end })),
      ],
    };
  });
  const from = start > today() ? start : today();
  const suggestions = tasks
    .filter((t) => !blocks.some((b) => String(b.task) === t.id && b.status === 'scheduled' && b.start.toISOString().slice(0, 10) >= today()))
    .flatMap((t) => suggestSlots({ id: t.id, estimatedMinutes: t.estimatedMinutes, deadline: t.deadline.toISOString().slice(0, 10) }, ctx, { from, limit: 1 }))
    .slice(0, 3)
    .map((s) => ({ taskId: s.taskId, start: `${s.date}T${s.start}:00Z`, end: `${s.date}T${s.end}:00Z`, score: s.score }));
  res.status(200).json({ weekStart: start, days, suggestions });
});

// [Дахин төлөвлөх]: өнгөрсөн өдрийн хийгдээгүй block-уудыг сонгосон 7 хоногийн сул цаг руу шилжүүлнэ.
// Сул цаг олдоогүй бол "missed" болгоно.
router.post('/replan', async (req, res) => {
  const week = weekOf(bodyOf(req));
  const from = week > today() ? week : today();
  const overdue = await StudyBlock.find({ user: req.userId, status: 'scheduled', start: { $lt: new Date(`${today()}T00:00:00Z`) } });
  let moved = 0;
  for (const block of overdue) {
    const ctx = await scheduleContext(req.userId);
    const duration = durationMin(slotOf(block));
    let slot = null;
    for (let i = 0; i < 7 && !slot; i++) slot = findSlotOnDate(addDays(from, i), duration, ctx, block.id);
    if (slot) {
      block.set(blockTimes(slot.date, slot.start, slot.end));
      await Task.updateOne({ _id: block.task, status: { $ne: 'completed' } }, { status: 'rescheduled' });
      moved += 1;
    } else block.status = 'missed';
    await block.save();
  }
  res.status(200).json({ created: 0, moved });
});

export default router;
