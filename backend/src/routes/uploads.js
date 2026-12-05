// TML-ADMIN (M05): зураг upload — зөвхөн админ, jpg/png, <= 2MB
import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path_ from 'node:path';
import multer from 'multer';
import { adminOnly } from '../middleware/auth.js';
import { ApiError, validationError } from '../lib/errors.js';
import { uploadDir } from '../config.js';

export const path = '/api/uploads';
const router = Router();

const MAX_BYTES = 2 * 1024 * 1024;
const parser = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } }).single('image');

const parseImage = (req, res) => new Promise((resolve, reject) => {
  parser(req, res, (err) => {
    if (!err) return resolve();
    if (err.code === 'LIMIT_FILE_SIZE') return reject(new ApiError(413, 'Зураг 2MB-аас бага байна', 'image'));
    return reject(validationError('image', 'Зураг илгээх хүсэлт буруу байна'));
  });
});

// Файлын төрлийг нэр, header-ээс биш агуулгаас нь (magic bytes) тогтооно
const extensionOf = (buf) => {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  return null;
};

router.post('/image', adminOnly, async (req, res) => {
  await parseImage(req, res);
  if (!req.file) throw validationError('image', 'Зураг сонгоно уу');
  const ext = extensionOf(req.file.buffer);
  if (!ext) throw validationError('image', 'Зөвхөн jpg/png зөвшөөрнө');
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(path_.join(uploadDir(), name), req.file.buffer);
  res.status(201).json({ url: `/uploads/${name}` });
});

export default router;
