// Аппын өгөгдөл: бүгд backend REST API-аас. Бичих үйлдэл бүрийн дараа серверээс дахин уншина.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ctx, useApp } from './context.js';
import { api, getToken, setToken } from '../lib/api.js';
import { taskBody, toBlock, toGrade, toSemesters, toSession, toTask } from '../lib/mappers.js';

export { useApp };

const SUCCESS_MS = 2500;
const EMPTY = {
  users: [], tasks: [], blocks: [], commitments: [], grades: [], sessions: [], lessons: [], shopItems: [],
  semesters: Array(8).fill(null), purchases: 0, activeUsers: 0,
};

async function allTasks() {
  const tasks = [];
  for (let page = 1; ; page += 1) {
    const res = await api(`/tasks?limit=100&page=${page}`);
    tasks.push(...res.tasks);
    if (tasks.length >= res.total || res.tasks.length === 0) return tasks.map(toTask);
  }
}

async function loadState() {
  const { user: me } = await api('/auth/me');
  const user = { id: me.id, name: me.name, email: me.email, role: me.role };
  const profile = {
    points: me.points, earnedPoints: me.earnedPoints, gpaTarget: me.gpaTarget,
    pointsLog: me.pointsLog, owned: me.ownedItems, equipped: me.equippedItems,
  };

  if (me.role === 'admin') {
    const [items, stats] = await Promise.all([api('/admin/shop/items'), api('/admin/stats')]);
    return { user, profile, data: { ...EMPTY, users: [user], shopItems: items.items, purchases: stats.purchases, activeUsers: stats.activeUsers } };
  }

  const [tasks, blocks, commitments, grades, sessions, lessons, semesters, shop] = await Promise.all([
    allTasks(), api('/study-blocks'), api('/commitments'), api('/grades'), api('/focus-sessions'),
    api('/lessons'), api('/semesters'), api('/shop/items'),
  ]);
  // Дэлгүүрээс нуусан ч өмнө нь авсан зүйл аватарт харагдсаар байна
  const hidden = me.ownedDetails.filter((own) => !shop.items.some((i) => i.id === own.id));
  return {
    user,
    profile,
    data: {
      ...EMPTY,
      users: [user],
      tasks,
      blocks: blocks.blocks.map(toBlock),
      commitments: commitments.commitments,
      grades: grades.grades.map(toGrade(me.id)),
      sessions: sessions.sessions.map(toSession),
      lessons: lessons.lessons,
      semesters: toSemesters(semesters.semesters),
      shopItems: [...shop.items, ...hidden],
    },
  };
}

const failure = (err) => ({
  error: err.message,
  field: err.field,
  errors: err.field ? { [err.field]: err.message } : undefined,
  code: err.status,
});

export function AppProvider({ children }) {
  const [state, setState] = useState(null); // { user, profile, data }
  const [boot, setBoot] = useState(() => (getToken() ? 'loading' : 'ready'));
  const [sync, setSync] = useState({ pending: 0, error: '', success: '' });
  const ref = useRef(null);
  ref.current = state;

  const refresh = useCallback(async () => {
    const next = await loadState();
    ref.current = next;
    setState(next);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    ref.current = null;
    setState(null);
    setBoot('ready');
    setSync({ pending: 0, error: '', success: '' });
  }, []);

  const start = useCallback(async () => {
    setBoot('loading');
    try {
      await refresh();
      setBoot('ready');
    } catch (err) {
      if (err.status === 401) logout();
      else setBoot(err.message);
    }
  }, [refresh, logout]);

  useEffect(() => {
    if (getToken()) start();
  }, [start]);

  useEffect(() => {
    if (!sync.success) return undefined;
    const t = setTimeout(() => setSync((s) => ({ ...s, success: '' })), SUCCESS_MS);
    return () => clearTimeout(t);
  }, [sync.success]);

  const actions = useMemo(() => {
    /** Бичих үйлдэл: loading → API → дахин унших → success / error */
    const mutate = async (work, success = 'Амжилттай хадгалагдлаа') => {
      setSync((s) => ({ pending: s.pending + 1, error: '', success: '' }));
      try {
        const result = await work();
        await refresh();
        setSync((s) => ({ ...s, pending: s.pending - 1, success }));
        return { ok: true, ...result };
      } catch (err) {
        if (err.status === 401) {
          logout();
          return failure(err);
        }
        // 422-ийг форм өөрөө талбар дээрээ харуулна
        setSync((s) => ({ ...s, pending: s.pending - 1, error: err.status === 422 ? '' : err.message }));
        return failure(err);
      }
    };

    const signIn = async (path, body) => {
      try {
        const { token } = await api(path, { method: 'POST', body });
        setToken(token);
        await refresh();
        return { ok: true };
      } catch (err) {
        setToken(null);
        return failure(err);
      }
    };

    const send = (path, method, body) => api(path, { method, body });

    return {
      login: (email, password) => signIn('/auth/login', { email, password }),
      signup: ({ name, email, password }) => signIn('/auth/signup', { name, email, password }),
      logout,
      updateProfile: ({ name, email }) => mutate(() => send('/auth/me', 'PATCH', { name, email })),

      addTask: (v) => mutate(async () => ({ task: toTask((await send('/tasks', 'POST', taskBody(v))).task) })),
      updateTask: (id, v) => mutate(() => send(`/tasks/${id}`, 'PATCH', taskBody(v))),
      deleteTask: (id) => mutate(() => send(`/tasks/${id}`, 'DELETE'), 'Даалгавар устгагдлаа'),
      completeTask: (id) => mutate(() => send(`/tasks/${id}`, 'PATCH', { status: 'completed' }), 'Даалгавар дууслаа'),
      /** Жагсаалтад байхгүй даалгавар: 403 уу, 404 үү */
      checkTask: (id) => api(`/tasks/${encodeURIComponent(id)}`).then(() => 200, (err) => err.status),

      addBlock: ({ taskId, date, start: from, end }) => mutate(() => send('/study-blocks', 'POST', { taskId, start: `${date}T${from}:00Z`, end: `${date}T${end}:00Z` })),
      updateBlock: (id, { status }) => mutate(() => send(`/study-blocks/${id}`, 'PATCH', { status })),
      rescheduleBlock: (id, date) => mutate(() => send(`/study-blocks/${id}/reschedule`, 'POST', { date }), 'Study block шилжлээ'),
      deleteBlock: (id) => mutate(() => send(`/study-blocks/${id}`, 'DELETE'), 'Study block устгагдлаа'),
      replan: () => mutate(() => send('/planner/replan', 'POST', {}), 'Төлөвлөгөө шинэчлэгдлээ'),

      addCommitment: (v) => mutate(() => send('/commitments', 'POST', { title: v.title, type: v.type, days: v.days, start: v.start, end: v.end })),
      updateCommitment: (id, v) => mutate(() => send(`/commitments/${id}`, 'PATCH', { title: v.title, type: v.type, days: v.days, start: v.start, end: v.end })),
      deleteCommitment: (id) => mutate(() => send(`/commitments/${id}`, 'DELETE'), 'Ачаалал устгагдлаа'),

      saveLessonGroup: (editIds, v) => {
        const group = editIds && ref.current.data.lessons.find((l) => editIds.includes(l.id))?.group;
        const body = { title: v.title, kind: v.kind, room: v.room, days: v.days, start: v.start, end: v.end };
        return mutate(() => send(group ? `/lessons/${group}` : '/lessons', group ? 'PUT' : 'POST', body));
      },
      deleteLessons: (ids) => {
        const groups = [...new Set(ref.current.data.lessons.filter((l) => ids.includes(l.id)).map((l) => l.group))];
        return mutate(async () => { for (const g of groups) await send(`/lessons/${g}`, 'DELETE'); }, 'Хичээл хасагдлаа');
      },

      startFocus: ({ taskId, plannedMinutes, blockId }) => mutate(() => send('/focus-sessions', 'POST', { taskId, plannedMinutes: Number(plannedMinutes), ...(blockId ? { blockId } : {}) }), 'Таймер эхэллээ'),
      stopFocus: (id) => mutate(() => send(`/focus-sessions/${id}/stop`, 'POST', {}), 'Focus session хадгалагдлаа'),

      addGrade: (v) => mutate(async () => {
        const { grade } = await send('/grades', 'POST', { courseName: v.courseName, credits: Number(v.credits), gradeBreakdown: {} });
        return { grade: toGrade(ref.current.user.id)(grade) };
      }),
      updateGrade: (id, breakdown) => mutate(() => send(`/grades/${id}`, 'PATCH', { gradeBreakdown: breakdown })),
      deleteGrade: (id) => mutate(() => send(`/grades/${id}`, 'DELETE'), 'Хичээл устгагдлаа'),

      saveGpa: (rows, target) => {
        const saved = ref.current.data.semesters;
        return mutate(async () => {
          for (let i = 0; i < 8; i += 1) {
            if (rows[i]) await send(`/semesters/${i + 1}`, 'PUT', { gpa: rows[i].gpa, credits: rows[i].credits });
            else if (saved[i]) await send(`/semesters/${i + 1}`, 'DELETE');
          }
          await send('/auth/me', 'PATCH', { gpaTarget: Number(target) });
        });
      },

      buyItem: (id) => mutate(() => send(`/shop/items/${id}/buy`, 'POST'), 'Амжилттай худалдаж авлаа'),
      toggleEquip: (id) => {
        const { profile, data } = ref.current;
        const typeOf = (x) => data.shopItems.find((i) => i.id === x)?.type;
        const itemIds = profile.equipped.includes(id)
          ? profile.equipped.filter((x) => x !== id)
          : [...profile.equipped.filter((x) => typeOf(x) !== typeOf(id)), id];
        return mutate(() => send('/auth/me/equipped', 'PUT', { itemIds }));
      },

      uploadImage: (file) => {
        const form = new FormData();
        form.append('image', file);
        return mutate(() => send('/uploads/image', 'POST', form), 'Зураг хуулагдлаа');
      },
      addShopItem: (v) => mutate(() => send('/admin/shop/items', 'POST', {
        name: v.name, type: v.type, pricePoints: Number(v.pricePoints), look: v.look, imageUrl: v.imageUrl || '/uploads/default.png',
      })),
      updateShopItem: (id, v) => mutate(() => send(`/admin/shop/items/${id}`, 'PATCH', {
        name: v.name, type: v.type, pricePoints: Number(v.pricePoints), look: v.look, ...(v.imageUrl ? { imageUrl: v.imageUrl } : {}),
      })),
      deleteShopItem: (id) => mutate(() => send(`/admin/shop/items/${id}`, 'DELETE'), 'Бараа устгагдлаа'),
    };
  }, [refresh, logout]);

  if (boot !== 'ready') {
    return (
      <main className="page" data-testid="app-boot">
        {boot === 'loading' ? (
          <p className="muted" role="status">Ачаалж байна…</p>
        ) : (
          <div className="banner-error" role="alert">
            <span>{boot}</span>
            <button type="button" className="btn ghost sm" onClick={start}>Дахин оролдох</button>
            <button type="button" className="btn ghost sm" onClick={logout}>Гарах</button>
          </div>
        )}
      </main>
    );
  }

  const data = state?.data ?? EMPTY;
  const value = {
    data,
    user: state?.user ?? null,
    profile: state?.profile ?? null,
    mine: data, // API зөвхөн өөрийн өгөгдлийг буцаана
    lessons: data.lessons,
    actions,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="sync-status" aria-live="polite">
        {sync.pending > 0 && <p className="notice" data-testid="api-loading">Хадгалж байна…</p>}
        {sync.pending === 0 && sync.success && <p className="notice" data-testid="api-success">{sync.success}</p>}
        {sync.error && (
          <p className="banner-error" role="alert" data-testid="api-error">
            <span>{sync.error}</span>
            <button type="button" className="btn ghost sm" onClick={() => setSync((s) => ({ ...s, error: '' }))}>Хаах</button>
          </p>
        )}
      </div>
    </Ctx.Provider>
  );
}
