// TML-DASH (M02)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireDate } from '../lib/validate.js';
import { Task } from '../models/Task.js';
import { scheduleContext } from '../services/schedule.js';
import { DAY_NAMES, addDays, durationMin, today, weekStart, weekday } from '../services/dates.js';
import { levelProgress } from '../services/rewards.js';

export const path = '/api/dashboard';
const router = Router();
router.use(requireAuth);

const round1 = (n) => Math.round(n * 10) / 10;

router.get('/', async (req, res) => {
  const date = req.query.date === undefined ? today() : requireDate(req.query, 'date', { label: 'date' });
  const [ctx, tasks] = await Promise.all([scheduleContext(req.userId), Task.find({ user: req.userId })]);
  const titleOf = (id) => tasks.find((t) => t.id === id)?.title || 'Даалгавар';
  const itemsOn = (d) => [
    ...ctx.lessons.filter((l) => l.weekday === weekday(d)).map((l) => ({ id: l.id, kind: 'lesson', title: l.title, start: l.start, end: l.end })),
    ...ctx.commitments.filter((c) => c.days.includes(weekday(d))).map((c) => ({ id: c.id, kind: 'commitment', title: c.title, start: c.start, end: c.end })),
    ...ctx.blocks.filter((b) => b.date === d && b.status !== 'missed').map((b) => ({ id: b.id, kind: 'study', title: titleOf(b.taskId), start: b.start, end: b.end, status: b.status })),
  ];
  const hours = (items) => round1(items.reduce((t, i) => t + durationMin(i), 0) / 60);
  const items = itemsOn(date).sort((a, b) => a.start.localeCompare(b.start));
  const yesterday = ctx.blocks.filter((b) => b.date === addDays(date, -1));
  const earned = req.user.pointsLog.reduce((t, e) => t + e.amount, 0);
  res.status(200).json({
    date,
    schedule: items.map((i) => ({ ...i, start: `${date}T${i.start}:00Z`, end: `${date}T${i.end}:00Z` })),
    stats: {
      studyBlocks: items.filter((i) => i.kind === 'study').length,
      plannedHours: hours(items.filter((i) => i.kind !== 'lesson')),
      yesterdayRate: yesterday.length ? Math.round((yesterday.filter((b) => b.status === 'done').length / yesterday.length) * 100) / 100 : 0,
    },
    workload: DAY_NAMES.map((day, i) => ({ day, hours: hours(itemsOn(addDays(weekStart(date), i))) })),
    avatar: { level: levelProgress(earned).level, equippedItems: req.user.equippedItems.map(String) },
    points: req.user.points,
  });
});

export default router;
