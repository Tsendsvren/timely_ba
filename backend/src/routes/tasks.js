import { Router } from 'express';
import { requireUser } from '../lib/identity.js';
import {
  bodyOf,
  requireString,
  requireNumber,
  requireOneOf,
  requireDate,
} from '../lib/validate.js';
import { validationError, forbidden, notFound } from '../lib/errors.js';
import { nextTaskId, insertTask, findTaskById, listTasksByUser, TASK_STATUSES } from '../store/tasks.js';

export const path = '/api/tasks';

export const KINDS = ['assignment', 'lab', 'exam', 'quiz'];
export const PRIORITIES = ['high', 'med', 'low'];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Deadline: `YYYY-MM-DD` (frontend-ийн date input) эсвэл ISO datetime
 * (`2026-10-23T23:59:00Z`). Бодит огноо байх ба өнгөрсөн байж болохгүй.
 * Өдрөөр өгсөн бол өнөөдөр хүртэл зөвшөөрнө (frontend-тэй адил).
 */
function requireDeadline(body) {
  const raw = body.deadline;
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    throw validationError('deadline', 'Deadline сонгоно уу');
  }
  if (typeof raw !== 'string') throw validationError('deadline', 'Огноо буруу байна');
  const v = raw.trim();

  if (DATE_ONLY.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
      throw validationError('deadline', 'Огноо буруу байна');
    }
    if (v < new Date().toISOString().slice(0, 10)) {
      throw validationError('deadline', 'Deadline өнгөрсөн байна');
    }
    return v;
  }

  if (DATE_TIME.test(v)) {
    const ms = Date.parse(v);
    if (Number.isNaN(ms)) throw validationError('deadline', 'Огноо буруу байна');
    if (ms < Date.now()) throw validationError('deadline', 'Deadline өнгөрсөн байна');
    return v;
  }

  throw validationError('deadline', 'Огноо буруу байна (YYYY-MM-DD эсвэл ISO datetime)');
}

/** Заавал биш текст: байхгүй бол default, байвал string ба урт шалгана. */
function optionalString(body, field, { label, max, fallback = '' }) {
  const raw = body[field];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') throw validationError(field, `${label} текст байх ёстой`);
  const v = raw.trim();
  if (v.length > max) throw validationError(field, `${label} ${max} тэмдэгтээс хэтрэхгүй`);
  return v;
}

const router = Router();

// Хэрэглэгч нэвтэрсэн эсэхийг x-user-id header-ээр шалгана (JWT — Лаб 6)
router.use(requireUser);

// GET /api/tasks — L4-TASK-LIST (M02 — B242270134)
// 200 {tasks, page, limit, total}; 422 буруу query; 401 header-гүй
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

router.get('/', (req, res) => {
  const q = parseListQuery(req.query);
  const { items, total } = listTasksByUser(req.userId, q);
  res.status(200).json({ tasks: items, page: q.page, limit: q.limit, total });
});

// GET /api/tasks/:id — L4-TASK-DETAIL
// 200 өөрийн task; 404 байхгүй id; 403 бусдын task; 401 header-гүй
router.get('/:id', (req, res) => {
  const task = findTaskById(req.params.id);
  if (!task) throw notFound();
  if (task.userId !== req.userId) throw forbidden('Бусдын мэдээлэлд хандах эрхгүй');
  res.status(200).json({ task });
});

// POST /api/tasks — L4-TASK-CREATE
// 201 амжилттай; 422 { message, field } буруу оролт (record нэмэгдэхгүй); 401 header-гүй
router.post('/', (req, res) => {
  const body = bodyOf(req);

  // Бүх талбарыг эхлээд шалгаж дуусгана — алдаа гарвал юу ч хадгалахгүй
  const title = requireString(body, 'title', { label: 'Гарчиг', max: 120 });
  const course = optionalString(body, 'course', { label: 'Хичээл', max: 80 });
  const kind = body.kind === undefined ? 'assignment' : requireOneOf(body, 'kind', KINDS, { label: 'Төрөл' });
  const deadline = requireDeadline(body);
  const priority = body.priority === undefined ? 'med' : requireOneOf(body, 'priority', PRIORITIES, { label: 'Ач холбогдол' });
  const estimatedMinutes = requireNumber(body, 'estimatedMinutes', {
    label: 'Хугацаа', min: 1, max: 1440, integer: true,
  });
  const notes = optionalString(body, 'notes', { label: 'Тэмдэглэл', max: 500 });

  const task = insertTask({
    id: nextTaskId(),
    userId: req.userId,
    title,
    course,
    kind,
    deadline,
    priority,
    estimatedMinutes,
    actualMinutes: 0,
    status: 'pending',
    notes,
  });

  res.status(201).json({ task });
});

export default router;
