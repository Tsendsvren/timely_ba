
import { Router } from 'express';
import { requireUser } from '../lib/identity.js';
import {
  bodyOf,
  requireString,
  requireOneOf
} from '../lib/validate.js';
import { validationError } from '../lib/errors.js';
import {
  nextCommitmentId,
  listCommitmentsByUser,
  insertCommitment
} from '../store/commitments.js';

export const path = '/api/commitments';

const router = Router();

// Хэрэглэгч нэвтэрсэн эсэхийг x-user-id header-ээр шалгана
router.use(requireUser);

// GET /api/commitments
// Зөвхөн тухайн хэрэглэгчийн commitment-үүдийг буцаана
router.get('/', (req, res) => {
  const commitments = listCommitmentsByUser(req.userId);

  res.status(200).json(commitments);
});

// POST /api/commitments
router.post('/', (req, res) => {
  const body = bodyOf(req);

  // 1. Гарчиг шалгах
  const title = requireString(body, 'title', {
    label: 'Гарчиг',
    min: 1,
    max: 100
  });

  // 2. Frontend-ийн бүх төрлийг зөвшөөрөх
  const type = requireOneOf(
    body,
    'type',
    ['job', 'club', 'habit'],
    { label: 'Төрөл' }
  );

  // 3. Frontend болон хуучин timeSlot хэлбэрийг дэмжих
  const usesTimeSlot = body.timeSlot !== undefined;

  if (
    usesTimeSlot &&
    (!body.timeSlot ||
      typeof body.timeSlot !== 'object' ||
      Array.isArray(body.timeSlot))
  ) {
    throw validationError(
      'timeSlot',
      'Цагийн мэдээлэл буруу байна'
    );
  }

  const source = usesTimeSlot ? body.timeSlot : body;

  const start = requireString(source, 'start');
  const end = requireString(source, 'end');

  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (!timePattern.test(start)) {
    throw validationError(
      usesTimeSlot ? 'timeSlot.start' : 'start',
      'Эхлэх цаг HH:mm форматтай байх ёстой'
    );
  }

  if (!timePattern.test(end) || end <= start) {
    throw validationError(
      usesTimeSlot ? 'timeSlot.end' : 'end',
      'Дуусах цаг эхлэх цагаас хойш байх ёстой'
    );
  }

  // 4. Давтагдах өдрүүд шалгах
  const days = body.days;

  if (
    days !== undefined &&
    (!Array.isArray(days) ||
      days.length === 0 ||
      days.some(
        (day) =>
          !Number.isInteger(day) ||
          day < 0 ||
          day > 6
      ) ||
      new Set(days).size !== days.length)
  ) {
    throw validationError(
      'days',
      'Давтагдах өдрүүд буруу байна'
    );
  }

  // Frontend хэлбэрээр ирсэн бол days заавал байна
  if (!usesTimeSlot && days === undefined) {
    throw validationError(
      'days',
      'Дор хаяж нэг өдөр сонгоно уу'
    );
  }

  // 5. Validation амжилттай болсны дараа хадгалах
  const commitment = insertCommitment({
    id: nextCommitmentId(),
    userId: req.userId,
    title,
    type,
    ...(days !== undefined
      ? { days: [...days].sort((a, b) => a - b) }
      : {}),
    start,
    end,
    timeSlot: { start, end }
  });

  res.status(201).json(commitment);
});

export default router;
