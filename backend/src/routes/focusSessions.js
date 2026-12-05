// TML-TIMER (M03)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireDate, requireNumber } from '../lib/validate.js';
import { conflict, notFound, validationError } from '../lib/errors.js';
import { findOwned, isId } from '../lib/owned.js';
import { FocusSession, serializeSession } from '../models/FocusSession.js';
import { Task } from '../models/Task.js';
import { StudyBlock } from '../models/StudyBlock.js';
import { User } from '../models/User.js';
import { today } from '../services/dates.js';
import { awardPoints } from '../services/points.js';
import {
  MAX_DAILY_FOCUS_MINUTES, MIN_REWARDED_SESSION_MINUTES, DAILY_STREAK_MINUTES,
  currentFocusStreak, focusWeekStart, productiveFocusDates,
} from '../services/rewards.js';

export const path = '/api/focus-sessions';
const router = Router();
router.use(requireAuth);

const running = () => conflict('Таймер аль хэдийн ажиллаж байна');

router.get('/', async (req, res) => {
  const filter = { user: req.userId };
  if (req.query.date !== undefined) filter.date = requireDate(req.query, 'date');
  const sessions = await FocusSession.find(filter).sort({ startedAt: 1 });
  res.status(200).json({ sessions: sessions.map(serializeSession) });
});

router.post('/', async (req, res) => {
  const body = bodyOf(req);
  if (typeof body.taskId !== 'string' || !body.taskId) throw validationError('taskId', 'Даалгавар сонгоно уу');
  const planned = body.plannedMinutes === undefined
    ? 25
    : requireNumber(body, 'plannedMinutes', { label: 'Хугацаа', min: 1, max: 480, integer: true });
  if (await FocusSession.exists({ user: req.userId, status: 'running' })) throw running();
  const task = isId(body.taskId) ? await Task.findOne({ _id: body.taskId, user: req.userId }) : null;
  if (!task) throw notFound();
  let block = null;
  if (body.blockId) {
    block = isId(body.blockId)
      ? await StudyBlock.findOne({ _id: body.blockId, user: req.userId, task: task._id, status: 'scheduled' })
      : null;
    if (!block) throw notFound('Study block олдсонгүй эсвэл эхлүүлэх боломжгүй');
  }
  try {
    const session = await FocusSession.create({
      user: req.userId, task: task._id, block: block?._id, date: today(), startedAt: new Date(), plannedMinutes: planned,
    });
    res.status(201).json({ session: serializeSession(session) });
  } catch (err) {
    if (err.code === 11000) throw running();
    throw err;
  }
});

router.post('/:id/stop', async (req, res) => {
  const found = await findOwned(FocusSession, req.params.id, req.userId);
  const body = bodyOf(req);
  const paused = body.pausedSeconds === undefined
    ? 0
    : requireNumber(body, 'pausedSeconds', { label: 'pausedSeconds', min: 0, max: 86400, integer: true });
  const endedAt = new Date();
  const minutes = Math.max(0, Math.floor((endedAt - found.startedAt - paused * 1000) / 60000));
  // Атом: зөвхөн ажиллаж байгаа session нэг л удаа зогсоно
  const session = await FocusSession.findOneAndUpdate(
    { _id: found._id, status: 'running' },
    { status: 'stopped', endedAt, minutes },
    { returnDocument: 'after' },
  );
  if (!session) throw conflict('Session аль хэдийн дууссан');
  await Task.updateOne({ _id: session.task }, { $inc: { actualMinutes: minutes } });

  const { date, plannedMinutes } = session;
  const all = (await FocusSession.find({ user: req.userId, status: 'stopped' })).map(serializeSession);
  const usedToday = all.filter((s) => s.date === date && s.id !== session.id).reduce((t, s) => t + s.minutes, 0);
  const todayMinutes = usedToday + minutes;
  const focusPoints = minutes >= MIN_REWARDED_SESSION_MINUTES
    ? Math.min(minutes, Math.max(0, MAX_DAILY_FOCUS_MINUTES - usedToday))
    : 0;
  const bonus = minutes >= Math.max(MIN_REWARDED_SESSION_MINUTES, plannedMinutes) ? Math.round(plannedMinutes * 0.2) : 0;

  const entries = [
    { date, amount: focusPoints, reason: `Focus хийсэн (${focusPoints} мин)`, key: `focus:${session.id}`, sourceId: session.id },
    { date, amount: bonus, reason: `Төлөвлөсөн focus хугацаа биелүүлсэн (${plannedMinutes} мин)`, key: `focus-bonus:${session.id}`, sourceId: session.id },
  ];
  const focusDays = productiveFocusDates(all);
  if (todayMinutes >= DAILY_STREAK_MINUTES) {
    const streak = currentFocusStreak(date, focusDays);
    entries.push({ date, amount: 5 * Math.min(streak, 7), reason: `Focus streak bonus (${streak} өдөр)`, key: `focus-streak:${date}` });
  }
  const week = focusWeekStart(date);
  if ([...focusDays].filter((d) => focusWeekStart(d) === week).length >= 5) {
    entries.push({ date, amount: 50, reason: '7 хоногт 5 өдөр focus хийсэн', key: `focus-week:${week}` });
  }
  let pointsEarned = 0;
  for (const entry of entries) pointsEarned += await awardPoints(req.userId, entry);

  session.set({ focusPointsEarned: focusPoints, pointsEarned });
  await session.save();
  const { points } = await User.findById(req.userId);
  res.status(200).json({ session: serializeSession(session), pointsEarned, points });
});

export default router;
