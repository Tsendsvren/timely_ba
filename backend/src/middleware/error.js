import { ApiError } from '../lib/errors.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({ message: 'Олдсонгүй' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) return res.status(err.status).json(err.toJSON());
  // express.json() задлах чадаагүй (буруу JSON)
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON буруу байна' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'Хүсэлт хэт том байна' });
  // MongoDB unique index зөрчил
  if (err?.code === 11000) return res.status(409).json({ message: 'Давхардсан бүртгэл байна', field: Object.keys(err.keyPattern || {}).pop() });
  if (err?.name === 'ValidationError') {
    const [field, detail] = Object.entries(err.errors)[0];
    return res.status(422).json({ message: detail.message, field });
  }
  console.error(err);
  res.status(500).json({ message: 'Серверийн алдаа' });
}
