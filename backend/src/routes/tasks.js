import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bodyOf, optionalString, requireDate, requireNumber, requireOneOf, requireString } from '../lib/validate.js';
import { validationError } from '../lib/errors.js';
import { findOwned } from '../lib/owned.js';
import { KINDS, PRIORITIES, TASK_STATUSES, Task, serializeTask } from '../models/Task.js';
import { StudyBlock } from '../models/StudyBlock.js';
import { FocusSession } from '../models/FocusSession.js';
import { awardPoints } from '../services/points.js';
import { today } from '../services/dates.js';

export const path = '/api/tasks';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Deadline: `YYYY-MM-DD` (frontend-ийн date input) эсвэл ISO datetime.
 * Шинээр үүсгэх үед өнгөрсөн байж болохгүй (allowPast: засах үед).
 */
function requireDeadline(body, { allowPast = false } = {}) {
  const raw = body.deadline;
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    throw validationError('deadline', 'Deadline сонгоно уу');
  }
  if (typeof raw !== 'string') throw validationError('deadline', 'Огноо буруу байна');
  const v = raw.trim();
  const dateOnly = DATE_ONLY.test(v);
  if (!dateOnly && !DATE_TIME.test(v)) throw validationError('deadline', 'Огноо буруу байна (YYYY-MM-DD эсвэл ISO datetime)');
  const d = new Date(dateOnly ? `${v}T00:00:00Z` : v);
  if (Number.isNaN(d.getTime()) || (dateOnly && d.toISOString().slice(0, 10) !== v)) {
    throw validationError('deadline', 'Огноо буруу байна');
  }
  const past = dateOnly ? v < new Date().toISOString().slice(0, 10) : d.getTime() < Date.now();
  if (!allowPast && past) throw validationError('deadline', 'Deadline өнгөрсөн байна');
  return { deadline: d, dateOnly };
}

// Талбар бүрийн шалгалт (POST болон PATCH хоёулаа ашиглана)
const FIELDS = {
  title: (b) => requireString(b, 'title', { label: 'Гарчиг', max: 120 }),
  course: (b) => optionalString(b, 'course', { label: 'Хичээл', max: 80 }),
  kind: (b) => requireOneOf(b, 'kind', KINDS, { label: 'Төрөл' }),
  priority: (b) => requireOneOf(b, 'priority', PRIORITIES, { label: 'Ач холбогдол' }),
  estimatedMinutes: (b) => requireNumber(b, 'estimatedMinutes', { label: 'Хугацаа', min: 1, max: 1440, integer: true }),
  notes: (b) => optionalString(b, 'notes', { label: 'Тэмдэглэл', max: 500 }),
};

const router = Router();
router.use(requireAuth);

// GET /api/tasks — L4-TASK-LIST (M02)
const ALLOWED_QUERY = ['status', 'from', 'to', 'page', 'limit'];

function parseListQuery(query) {
  for (const key of Object.keys(query)) {
    if (!ALLOWED_QUERY.includes(key)) throw validationError(key, `Query "${key}" зөвшөөрөгдөөгүй`);
    if (typeof query[key] !== 'string') throw validationError(key, `Query "${key}" нэг л утгатай байна`);
  }
  const q = {};
  if (query.status !== undefined) q.status = requireOneOf(query, 'status', TASK_STATUSES, { label: 'Төлөв' });
  if (query.from !== undefined) q.from = requireDate(query, 'from', { label: 'Эхлэх огноо' });
  if (query.to !== undefined) q.to = requireDate(query, 'to', { label: 'Дуусах огноо' });
  if (q.from && q.to && q.from > q.to) throw validationError('to', 'Дуусах огноо эхлэх огнооноос өмнө байж болохгүй');
  q.page = query.page !== undefined
    ? requireNumber(query, 'page', { label: 'Хуудас', min: 1, max: 10000, integer: true })
    : 1;
  q.limit = query.limit !== undefined
    ? requireNumber(query, 'limit', { label: 'Хуудасны хэмжээ', min: 1, max: 100, integer: true })
    : 20;
  return q;
}

router.get('/', async (req, res) => {
  const q = parseListQuery(req.query);
  const filter = { user: req.userId };
  if (q.status) filter.status = q.status;
  if (q.from || q.to) {
    filter.deadline = {
      ...(q.from ? { $gte: new Date(`${q.from}T00:00:00Z`) } : {}),
      ...(q.to ? { $lte: new Date(`${q.to}T23:59:59.999Z`) } : {}),
    };
  }
  const [tasks, total] = await Promise.all([
    Task.find(filter).sort({ deadline: 1, _id: 1 }).skip((q.page - 1) * q.limit).limit(q.limit),
    Task.countDocuments(filter),
  ]);
  res.status(200).json({ tasks: tasks.map(serializeTask), page: q.page, limit: q.limit, total });
});

// GET /api/tasks/:id — L4-TASK-DETAIL (M03)
router.get('/:id', async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.userId);
  res.status(200).json({ task: serializeTask(task) });
});

// POST /api/tasks — L4-TASK-CREATE (M03). Эзэмшигчийг token-оос тогтооно.
router.post('/', async (req, res) => {
  const body = bodyOf(req);
  const input = {
    title: FIELDS.title(body),
    course: FIELDS.course(body),
    kind: body.kind === undefined ? 'assignment' : FIELDS.kind(body),
    ...requireDeadline(body),
    priority: body.priority === undefined ? 'med' : FIELDS.priority(body),
    estimatedMinutes: FIELDS.estimatedMinutes(body),
    notes: FIELDS.notes(body),
  };
  const task = await Task.create({ ...input, user: req.userId });
  res.status(201).json({ task: serializeTask(task) });
});

// PATCH /api/tasks/:id — TML-TASK (M03): зөвхөн ирсэн талбарууд
router.patch('/:id', async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.userId);
  const body = bodyOf(req);
  const patch = {};
  for (const [field, parse] of Object.entries(FIELDS)) {
    if (body[field] !== undefined) patch[field] = parse(body);
  }
  if (body.deadline !== undefined) Object.assign(patch, requireDeadline(body, { allowPast: true }));
  if (body.status !== undefined) patch.status = requireOneOf(body, 'status', TASK_STATUSES, { label: 'Төлөв' });
  if (Object.keys(patch).length === 0) throw validationError('body', 'Өөрчлөх утга алга');

  const completing = patch.status === 'completed' && task.status !== 'completed';
  const date = today();
  if (completing) patch.completedAt = date;
  task.set(patch);
  await task.save();

  let pointsEarned = 0;
  let cancelledBlocks = 0;
  if (completing) {
    // Хийгдээгүй (товлогдсон) Study block-ууд хэрэггүй болно
    cancelledBlocks = (await StudyBlock.deleteMany({ task: task._id, status: 'scheduled' })).deletedCount;
    const base = { low: 10, med: 20, high: 30 }[task.priority] || 0;
    const bonus = date < task.deadline.toISOString().slice(0, 10) ? 10 : 0;
    pointsEarned = await awardPoints(req.userId, {
      date, amount: base + bonus, reason: `Даалгавар дуусгасан: ${task.title}`, key: `task:${task.id}`, sourceId: task.id,
    });
  }
  res.status(200).json({ task: serializeTask(task), pointsEarned, cancelledBlocks });
});

// DELETE /api/tasks/:id — холбоотой block, session-ууд хамт устна
router.delete('/:id', async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.userId);
  await Promise.all([StudyBlock.deleteMany({ task: task._id }), FocusSession.deleteMany({ task: task._id })]);
  await task.deleteOne();
  res.status(204).end();
});

export default router;
