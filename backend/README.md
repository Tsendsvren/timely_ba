# Timely backend — Express REST API + MongoDB

```bash
npm ci
npm start              # = npm run start:grader. http://localhost:4000
npm run seed           # хоосон санд жишээ өгөгдөл
npm run test:ci        # Vitest + Supertest
npm run start:e2e      # түр MongoDB + seed (Playwright ашиглана, порт 4100)
```

| Орчны хувьсагч | Тайлбар | Анхдагч |
|---|---|---|
| `MONGODB_URI` | MongoDB холболт | `mongodb://127.0.0.1:27017/timely` |
| `JWT_SECRET` | JWT гарын үсгийн түлхүүр | асах бүрд санамсаргүй |
| `PORT` | порт | `4000` |
| `UPLOAD_DIR` | зургийн хавтас | `backend/uploads` |
| `SEED_DEMO` | `false` бол демо өгөгдөл нэмэхгүй | `true` |
| `APP_TZ_OFFSET_MINUTES` | "өнөөдөр"-ийг тооцох цагийн бүс | `480` (Улаанбаатар) |

## Эрх

- `/api/health`, `/api/auth/signup`, `/api/auth/login`, `GET /uploads/*` — нээлттэй.
- Бусад бүх endpoint: `Authorization: Bearer <token>`, үгүй бол 401.
- Бусдын record: 403, байхгүй id: 404.
- `/api/admin/*`, `POST /api/uploads/image`: зөвхөн admin (member → 403).
- Зураг: png/jpg (агуулгаар шалгана), 2MB хүртэл.

Алдааны формат: `{ "message": "...", "field": "..." }`. Статус: 400, 401, 403, 404, 409, 413, 422.

## Бүтэц

`src/models` (Mongoose) · `src/routes` (автоматаар холбогдоно: `export const path`, `export default router`) ·
`src/services` (төлөвлөлт, дүн, оноо) · `src/middleware` (auth, error)
