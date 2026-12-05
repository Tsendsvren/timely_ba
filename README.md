# Timely — Ухаалаг оюутны хуваарь (F.ITM301)

MERN систем: React (Vite) → Express REST API → MongoDB (Mongoose). JWT (Bearer) нэвтрэлт, member/admin эрх.

## Docker-оор ажиллуулах

```bash
copy .env.example .env        # JWT_SECRET-д урт санамсаргүй утга бичнэ (заавал биш)
docker compose up --build   # http://localhost:8080  (API: http://localhost:4000/api/health)
docker compose down         # өгөгдөл volume-д үлдэнэ; `down -v` бол устна
```

## Docker-гүй (MongoDB тусад нь ажиллаж байх ёстой)
```bash
# 1-р терминал
cd backend
copy .env.example .env
npm install
node --env-file=.env src/server.js
npm run test:ci

# 2-р терминал
cd ../frontend
npm install
npm run dev
npm run test:ci
npm run e2e:install
npm run test:e2e
```

Демо бүртгэл (хоосон санд автоматаар үүснэ, `SEED_DEMO=false` бол үүсэхгүй):
`bolormaa@must.edu.mn / Secret123` (member), `admin@must.edu.mn / Admin1234` (admin).
Эдгээр нууц үг нийтэд ил тул бодит орчинд `SEED_DEMO=false` болгоно.

## Тест

```bash
cd backend && npm run test:ci     # Vitest + Supertest, түр MongoDB (анх удаа mongod татна)
cd frontend && npm run test:ci    # Vitest + Testing Library
cd frontend && npm run test:e2e   # Playwright: @crud @validation @role @integration (backend-ийг өөрөө асаана)
```

- `test:e2e`-ийн өмнө `backend`-д `npm ci` хийсэн байх ёстой. Browser байхгүй бол `npx playwright install chromium`.
- Интернэтгүй/өөрийн mongod ашиглах бол `MONGOMS_SYSTEM_BINARY=/path/to/mongod` эсвэл `MONGODB_URI_TEST=mongodb://...`
  (**анхаар:** `MONGODB_URI_TEST` санг тест цэвэрлэнэ).
- Component тестүүд `frontend/src/test/memoryStore.jsx` (санах ойн орлуулагч) дээр ажиллана.
  Бодит API-г backend тест, `api-store.test.jsx` болон Playwright шалгана.

Бүтэц: `frontend/`, `backend/`, `docs/01–04`, `team-spec.json`, `WORK_ALLOCATION.md`.
