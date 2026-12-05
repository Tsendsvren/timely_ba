# Timely backend (Лаб 4: Express REST API)

```bash
cd backend
npm ci
npm run start:grader     # http://localhost:4000  (PORT env-ээр солино)
npm run test:ci          # Vitest + Supertest
```

- Өгөгдөл санах ойд хадгалагдана (MongoDB — Лаб 5, JWT хамгаалалт — Лаб 6).
- Лаб 6 хүртэл хэрэглэгчийг `x-user-id: <id>` header-ээр тодорхойлно (`src/lib/identity.js`).
- Алдааны формат: `{ "message": "...", "field": "..." }` (field нь validation алдаанд). Validation: 400/422, 401, 403, 404, 409.

## Шинэ endpoint нэмэх (гишүүн бүр)

`src/routes/<нэр>.js` файл үүсгэхэд автоматаар холбогдоно (`app.js`, `routes/index.js`-ийг засахгүй):

```js
export const path = '/api/tasks';
export default router;
```

Өгөгдлийг `src/store/<нэр>.js`-д хадгалж, `registerStore(reset)`-ээр бүртгүүлбэл тест бүрийн өмнө `resetAll()` цэвэрлэнэ.
Нийтлэг validation: `src/lib/validate.js` (`requireString`, `requireNumber`, `requireDate`, ...).
Хэрэглэгч шаардах endpoint-д `requireUser` (`src/lib/identity.js`) ашиглана.
