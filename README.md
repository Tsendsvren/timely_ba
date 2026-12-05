# Timely — Ухаалаг оюутны хуваарь (F.ITM301)

Бие даалт 1: зөвхөн Frontend + mock data (backend `/api/` руу хүсэлт илгээхгүй).
Бие даалт 2 (Лаб 4–6): `backend/` — Express REST API (Лаб 4: санах ойн өгөгдөл).

```bash
cd frontend
npm ci
npm run dev        # хөгжүүлэлт
npm run build      # build
npm run test:ci    # Vitest (unit/component)
npm run test:e2e   # Playwright: @crud, @validation, @role
```

Mock нэвтрэлт: `bolormaa@must.edu.mn / Secret123` (member), `admin@must.edu.mn / Admin1234` (admin).

Бүтэц: `frontend/`, `backend/` (Бие даалт 2), `docs/01–04`, `team-spec.json`, `WORK_ALLOCATION.md`.

## Backend (Лаб 4)

```bash
cd backend
npm ci
npm run start:grader   # http://localhost:4000/api/health
npm run test:ci
```
