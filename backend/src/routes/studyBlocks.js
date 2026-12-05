// TML-PLAN, TML-DASH (M02); TML-RESCHED (M04)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, requireDate, requireNumber, requireOneOf } from '../lib/validate.js';
import { conflict, notFound, validationError } from '../lib/errors.js';
import { findOwned, isId } from '../lib/owned.js';
import { StudyBlock, blockTimes, serializeBlock, slotOf } from '../models/StudyBlock.js';
import { Task, serializeTask } from '../models/Task.js';
import { FocusSession } from '../models/FocusSession.js';
import { scheduleContext } from '../services/schedule.js';
import { findSlotOnDate, isFree, suggestSlots } from '../services/scheduler.js';
import { durationMin, today } from '../services/dates.js';
import { awardPoints } from '../services/points.js';

export const path = '/api/study-blocks';
const router = Router();
router.use(requireAuth);

const ISO = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:00(\.000)?)?Z$/;

function requireSlotPart(body, field) {
  const m = typeof body[field] === 'string' ? ISO.exec(body[field]) : null;
  if (!m || Number.isNaN(Date.parse(body[field])) || new Date(body[field]).toISOString().slice(0, 10) !== m[1]) {
    throw validationError(field, `${field} буруу байна (YYYY-MM-DDTHH:mm:00Z)`);
  }
  return { date: m[1], time: m[2] };
}

router.get('/', async (req, res) => {
  const blocks = await StudyBlock.find({ user: req.userId }).sort({ start: 1 });
  res.status(200).json({ blocks: blocks.map(serializeBlock) });
});

// "/suggestions" нь "/:id"-ээс өмнө зарлагдана
router.get('/suggestions', async (req, res) => {
  const estimatedMinutes = req.query.estimatedMinutes === undefined
    ? 60
    : requireNumber(req.query, 'estimatedMinutes', { min: 1, max: 1440, integer: true });
  const deadline = req.query.deadline === undefined ? undefined : requireDate(req.query, 'deadline');
  const ctx = await scheduleContext(req.userId);
  const suggestions = suggestSlots({ estimatedMinutes, deadline }, ctx, { from: today() }).map((s) => ({
    start: `${s.date}T${s.start}:00Z`, end: `${s.date}T${s.end}:00Z`, score: s.score, reasons: s.reasons,
  }));
  res.status(200).json({ suggestions });
});

router.post('/', async (req, res) => {
  const body = bodyOf(req);
  if (typeof body.taskId !== 'string' || !body.taskId) throw validationError('taskId', 'Даалгавар сонгоно уу');
  const from = requireSlotPart(body, 'start');
  const to = requireSlotPart(body, 'end');
  if (from.date !== to.date) throw validationError('end', 'Block нэг өдөрт багтана');
  if (to.time <= from.time) throw validationError('end', 'Дуусах цаг эхлэх цагаас хойш байх ёстой');
  if (durationMin({ start: from.time, end: to.time }) < 15) throw validationError('end', 'Study block хамгийн багадаа 15 минут байна');
  if (from.date < today()) throw validationError('start', 'Өнгөрсөн өдөрт Study block нэмэх боломжгүй');
  // Бусдын даалгаврыг "байхгүй" гэж үзнэ
  const task = isId(body.taskId) ? await Task.findOne({ _id: body.taskId, user: req.userId }) : null;
  if (!task) throw notFound();
  if (task.status === 'completed') throw conflict('Дууссан даалгаварт block нэмэхгүй');
  if (!isFree(from.date, from.time, to.time, await scheduleContext(req.userId))) {
    throw conflict('Энэ цагт өөр үйл ажиллагаа байна');
  }
  const block = await StudyBlock.create({ user: req.userId, task: task._id, ...blockTimes(from.date, from.time, to.time), status: 'scheduled' });
  res.status(201).json({ block: serializeBlock(block) });
});

router.patch('/:id', async (req, res) => {
  const block = await findOwned(StudyBlock, req.params.id, req.userId);
  const status = requireOneOf(bodyOf(req), 'status', ['scheduled', 'done', 'missed'], { label: 'status' });
  if (status === 'scheduled' && (await Task.exists({ _id: block.task, status: 'completed' }))) {
    throw conflict('Даалгавар дууссан тул block-ийг буцаах боломжгүй');
  }
  const completing = status === 'done' && block.status !== 'done';
  block.status = status;
  await block.save();
  let pointsEarned = 0;
  if (completing) {
    // Block-ийн 80%-иас доошгүй хугацаанд focus хийсэн бол +15
    const sessions = await FocusSession.find({ block: block._id, status: 'stopped' });
    const focused = sessions.reduce((total, s) => total + s.minutes, 0);
    if (focused >= Math.ceil(durationMin(slotOf(block)) * 0.8)) {
      pointsEarned = await awardPoints(req.userId, {
        date: today(), amount: 15, reason: 'Study block биелүүлсэн', key: `block:${block.id}`, sourceId: block.id,
      });
    }
  }
  res.status(200).json({ block: serializeBlock(block), pointsEarned });
});

// TML-RESCHED (M04): өөр өдрийн эхний сул цаг руу шилжүүлнэ
router.post('/:id/reschedule', async (req, res) => {
  const block = await findOwned(StudyBlock, req.params.id, req.userId);
  const date = requireDate(bodyOf(req), 'date', { label: 'date' });
  if (date < today()) throw validationError('date', 'Өнгөрсөн өдөр рүү шилжүүлэхгүй');
  if (block.status === 'done') throw conflict('Дууссан block-ийг шилжүүлэхгүй');
  const ctx = await scheduleContext(req.userId);
  const slot = findSlotOnDate(date, durationMin(slotOf(block)), ctx, block.id);
  if (!slot) throw conflict('Тухайн өдөр сул цаг алга');
  block.set({ ...blockTimes(slot.date, slot.start, slot.end), status: 'scheduled' });
  await block.save();
  const task = await Task.findById(block.task);
  if (task.status !== 'completed') {
    task.status = 'rescheduled';
    await task.save();
  }
  res.status(200).json({ block: serializeBlock(block), task: serializeTask(task) });
});

router.delete('/:id', async (req, res) => {
  const block = await findOwned(StudyBlock, req.params.id, req.userId);
  await block.deleteOne();
  res.status(204).end();
});

export default router;
