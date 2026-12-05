import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import { PageHeader, EmptyState, Badge, PRIORITY, STATUS } from '../components/ui.jsx';
import WeekCalendar from '../components/WeekCalendar.jsx';
import SuggestionStrip from '../components/SuggestionStrip.jsx';
import ManualBlockForm from '../components/ManualBlockForm.jsx';
import { TODAY, addDays, weekStart, DAY_NAMES, toMin, toHHMM, isTime, weekday } from '../lib/dates.js';
import { suggestSlots, blockDuration, findSlotOnDate, DAY_START } from '../lib/scheduler.js';
import { spentMinutes, remainingMinutes } from '../lib/progress.js';
import { LESSON_KINDS } from '../lib/validate.js';
import '../styles/m02.css';
import { settle } from '../lib/settle.js';

const PAGE_SIZE = 5;
const MAX_SUGGESTIONS = 3;
const MSG_TIMEOUT_MS = 5000;
const MAX_WEEKS_AHEAD = 12; // хэдэн 7 хоног урагш гүйлгэж болох

/** "2026-10-19", "2026-10-25" -> "10-р сарын 19 – 25" */
function weekLabel(from, to) {
  const [, m1, d1] = from.split('-').map(Number);
  const [, m2, d2] = to.split('-').map(Number);
  return m1 === m2 ? `${m1}-р сарын ${d1} – ${d2}` : `${m1}-р сарын ${d1} – ${m2}-р сарын ${d2}`;
}

export default function Planner() {
  const { mine, lessons, data, actions } = useApp();
  const location = useLocation();
  // Өөр хуудаснаас (жишээ нь даалгавар дуусгаад) ирсэн мэдэгдэл
  const [msg, setMsg] = useState(() => (location.state?.msg ? { text: location.state.msg, ok: true } : null)); // { text, ok }
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const title = (id) => data.tasks.find((t) => t.id === id)?.title || '';
  const newTaskId = location.state?.newTaskId || '';
  const ctxNow = () => ({ lessons, commitments: mine.commitments, blocks: mine.blocks });

  // ---- 7 хоногоор гүйлгэх: 0 = энэ 7 хоног, 1 = дараагийн 7 хоног ... ----
  const [weekOffset, setWeekOffset] = useState(0);
  const thisWeek = weekStart(TODAY);
  const start = addDays(thisWeek, weekOffset * 7);
  const end = addDays(start, 6);
  const offsetOf = (date) => Math.round((Date.parse(weekStart(date)) - Date.parse(thisWeek)) / (7 * 86400000));
  const goWeek = (n) => setWeekOffset(Math.min(MAX_WEEKS_AHEAD, Math.max(0, n)));

  // ---- Study block-ийг өөрөө байрлуулах ----
  const openTasks = useMemo(
    () => mine.tasks.filter((t) => t.status !== 'completed').sort((a, b) => a.deadline.localeCompare(b.deadline)),
    [mine.tasks],
  );
  const durOf = (taskId) => {
    const t = mine.tasks.find((x) => x.id === taskId);
    return t ? blockDuration(t) : 60;
  };
  const endFor = (s0, taskId) => {
    if (!isTime(s0)) return '';
    return toHHMM(Math.min(23 * 60 + 45, toMin(s0) + durOf(taskId)));
  };
  // Өгсөн өдрөөс эхлэн (өнгөрсөн өдрийг алгасаж) 7 хоногийн эхний сул цаг
  const firstFree = (from, taskId) => {
    const d0 = from < TODAY ? TODAY : from;
    for (let i = 0; i < 7; i++) {
      const slot = findSlotOnDate(addDays(d0, i), durOf(taskId), ctxNow());
      if (slot) return slot;
    }
    return { date: d0, start: '09:00' };
  };
  const [manual, setManual] = useState(() => {
    const taskId = mine.tasks.some((t) => t.id === newTaskId) ? newTaskId : '';
    const slot = firstFree(TODAY, taskId);
    return { taskId, date: slot.date, start: slot.start, end: endFor(slot.start, taskId) };
  });
  // Форм зөвхөн хэрэгтэй үед харагдана: шинэ даалгавар нэмээд ирэх, календарь дээр дарах, товч дарах
  const [showForm, setShowForm] = useState(!!newTaskId);
  const [manualErr, setManualErr] = useState(null);
  const [focusKey, setFocusKey] = useState(newTaskId ? 1 : 0);

  const openForm = () => {
    setManualErr(null);
    setManual((m) => {
      const slot = firstFree(start, m.taskId);
      return { ...m, date: slot.date, start: slot.start, end: endFor(slot.start, m.taskId) };
    });
    setShowForm(true);
    setFocusKey((k) => k + 1);
  };
  const closeForm = () => {
    setShowForm(false);
    setManualErr(null);
  };
  const changeManual = (patch) => {
    setManualErr(null);
    // Формоос өөр 7 хоногийн өдөр сонговол календарь тэр 7 хоног руу шилжинэ
    if (patch.date && /^\d{4}-\d{2}-\d{2}$/.test(patch.date) && patch.date >= TODAY) goWeek(offsetOf(patch.date));
    setManual((m) => {
      const next = { ...m, ...patch };
      // Даалгавар эсвэл эхлэх цаг солигдоход дуусах цагийг даалгаврын хугацаагаар автоматаар тооцно
      if ('taskId' in patch || 'start' in patch) next.end = endFor(next.start, next.taskId) || next.end;
      return next;
    });
  };
  // Календарийн багана дээр дарахад: тухайн өдөр, цагийг формд оруулна (өнгөрсөн өдөрт биш)
  const pickSlot = (date, s) => {
    if (date < TODAY) return;
    const s0 = s || findSlotOnDate(date, durOf(manual.taskId), ctxNow())?.start || toHHMM(DAY_START);
    setManualErr(null);
    setManual((m) => ({ ...m, date, start: s0, end: endFor(s0, m.taskId) }));
    setShowForm(true);
    setFocusKey((k) => k + 1);
  };
  const addManual = () => {
    if (!manual.taskId) {
      setManualErr('Даалгавраа сонгоно уу');
      return;
    }
    settle(actions.addBlock({ taskId: manual.taskId, date: manual.date, start: manual.start, end: manual.end }), (r) => {
      if (r.error) {
        setManualErr(r.error);
        return;
      }
      // Амжилттай нэмсний дараа формыг хааж, дараагийн удаад өөр даалгавар сонгоно
      setShowForm(false);
      setManualErr(null);
      setManual((m) => ({ ...m, taskId: '' }));
      const [, mo, da] = manual.date.split('-').map(Number);
      setMsg({ text: `Study block нэмэгдлээ: ${mo}/${da} ${DAY_NAMES[weekday(manual.date)]} ${manual.start}–${manual.end}`, ok: true });
    });
  };

  // Мэдэгдлийг хэдэн секундын дараа нуух
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), MSG_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [msg]);

  // ---- 7 хоногийн календарь ----
  const days = useMemo(() => {
    const titleOf = (id) => data.tasks.find((t) => t.id === id)?.title || '';
    return DAY_NAMES.map((n, i) => {
      const d = addDays(start, i);
      const items = [
        ...lessons.filter((l) => l.weekday === i).map((l) => ({
          key: l.id, s: l.start, e: l.end, t: l.title, tone: 'blu',
          sub: [l.room, LESSON_KINDS[l.kind]].filter(Boolean).join(' · '), // анги · хэлбэр
        })),
        ...mine.commitments.filter((c) => c.days.includes(i)).map((c) => ({ key: c.id + d, s: c.start, e: c.end, t: c.title, tone: 'amb' })),
        ...mine.blocks.filter((b) => b.date === d).map((b) => ({
          key: b.id,
          s: b.start,
          e: b.end,
          t: (b.status === 'missed' ? 'Хоцорсон: ' : 'Study: ') + titleOf(b.taskId),
          tone: b.status === 'missed' ? 'red' : b.status === 'done' ? 'grn' : 'pri',
          to: `/tasks/${b.taskId}`,
        })),
      ].sort((a, b) => toMin(a.s) - toMin(b.s));
      return { n, d, isToday: d === TODAY, isPast: d < TODAY, items };
    });
  }, [start, lessons, mine.commitments, mine.blocks, data.tasks]);

  // ---- Сул цагт Study block санал ----
  // Ирээдүйд товлогдсон блокгүй, дуусаагүй даалгаврууд — эдгээрт л санал хэрэгтэй
  // Дууссан block-ууд болон focus хийсэн хугацаа даалгаврын тооцоолсон хугацааг нөхсөн бол санал хэрэггүй.
  // Үлдсэн хугацаа байвал зөвхөн үлдсэн минутаар санал гаргана.
  const needsBlock = useMemo(() => {
    const hasFuture = (id) => mine.blocks.some((b) => b.taskId === id && b.status === 'scheduled' && b.date >= TODAY);
    return mine.tasks
      .filter((t) => t.status !== 'completed' && !hasFuture(t.id))
      .map((t) => ({ ...t, estimatedMinutes: remainingMinutes(t, mine.blocks) }))
      .filter((t) => t.estimatedMinutes > 0);
  }, [mine.tasks, mine.blocks]);
  const suggestions = useMemo(() => {
    const ctx = { lessons, commitments: mine.commitments, blocks: mine.blocks };
    return [...needsBlock]
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .flatMap((t) => suggestSlots(t, ctx, { from: TODAY, limit: 1 }))
      .slice(0, MAX_SUGGESTIONS);
  }, [lessons, needsBlock, mine.commitments, mine.blocks]);

  // ---- Даалгаврын жагсаалт: хайлт, шүүлтүүр, хуудаслалт ----
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return mine.tasks
      .filter((t) => (status === 'all' ? true : t.status === status))
      .filter((t) => t.title.toLowerCase().includes(needle))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [mine.tasks, q, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  const add = (s) => {
    settle(actions.addBlock({ taskId: s.taskId, date: s.date, start: s.start, end: s.end }), (r) => {
      setMsg(r.error ? { text: r.error, ok: false } : { text: 'Study block нэмэгдлээ', ok: true });
    });
  };
  // [Дахин төлөвлөх] — сул цагийг дахин тооцно (TML-PLAN).
  // Хоцорсон блок шилжүүлэх нь M04-ийн reschedule логик: AppContext-д replan нэмэгдсэн бол түүнийг дуудна.
  const replan = () => {
    settle(actions.replan?.(), (r) => {
      if (r?.error) {
        setMsg({ text: r.error, ok: false });
        return;
      }
      if (r?.moved) {
        setMsg({ text: `${r.moved} блок шилжлээ`, ok: true });
        return;
      }
      setMsg({
        text: suggestions.length ? `Сул цагийг дахин тооцлоо: ${suggestions.length} санал` : 'Сул цагийг дахин тооцлоо: шинэ санал алга',
        ok: true,
      });
    });
  };

  const nothingYet = mine.tasks.length === 0 && days.every((d) => d.items.length === 0);

  return (
    <main className="page" data-testid="page-planner">
      <PageHeader title="Ухаалаг цаг төлөвлөгч" sub={`${weekLabel(start, end)} · Хатуу хуваарь + сул цагт Study block`}>
        <button type="button" className="btn ghost" onClick={replan} data-testid="replan">Дахин төлөвлөх</button>
        <Link className="btn pri" to="/tasks/new">+ Даалгавар нэмэх</Link>
      </PageHeader>

      {msg && (
        <p className={msg.ok ? 'notice' : 'banner-error'} role="status" data-testid="planner-msg">{msg.text}</p>
      )}

      {lessons.length === 0 && (
        <p className="notice m02-ask" data-testid="no-lessons">
          <span>Хичээлийн хуваарь оруулаагүй байна. Лекцийн цагаа оруулбал тэр үед Study block санал болгохгүй.</span>
          <Link className="btn pri sm" to="/lessons">Хуваарь оруулах</Link>
        </p>
      )}

      {nothingYet ? (
        <section className="card">
          <EmptyState title="Одоогоор төлөвлөгөө алга. Даалгавар нэмж Study block санал аваарай.">
            <Link className="btn pri sm" to="/tasks/new">Даалгавар нэмэх</Link>
          </EmptyState>
        </section>
      ) : (
        <>
          {/* Бүх даалгавар товлогдсон бол санал болгох хэсэг алга болно */}
          {needsBlock.length > 0 && (
            <SuggestionStrip
              suggestions={suggestions}
              titleOf={title}
              onAdd={add}
              emptyText="Энэ 7 хоногт сул цаг олдсонгүй. Доорх календарийг дараагийн 7 хоног руу гүйлгээд өөрөө байрлуулна уу."
            />
          )}

          {showForm && (
            <ManualBlockForm
              tasks={openTasks}
              minDate={TODAY}
              value={manual}
              onChange={changeManual}
              onSubmit={addManual}
              onCancel={closeForm}
              error={manualErr}
              focusKey={focusKey}
            />
          )}

          <WeekCalendar
            key={start}
            days={days}
            onPick={openTasks.length ? pickSlot : undefined}
            picked={showForm && manual.taskId ? manual : null}
            toolbar={
              <div className="m02-weeknav" data-testid="week-nav">
                <div className="m02-weeknav-arrows">
                  <button type="button" className="btn ghost sm" onClick={() => goWeek(weekOffset - 1)} disabled={weekOffset <= 0} aria-label="Өмнөх 7 хоног" data-testid="week-prev">←</button>
                  <strong data-testid="week-label">{weekLabel(start, end)}</strong>
                  <button type="button" className="btn ghost sm" onClick={() => goWeek(weekOffset + 1)} disabled={weekOffset >= MAX_WEEKS_AHEAD} aria-label="Дараагийн 7 хоног" data-testid="week-next">→</button>
                  {weekOffset !== 0 && (
                    <button type="button" className="btn ghost sm" onClick={() => goWeek(0)} data-testid="week-today">Энэ 7 хоног</button>
                  )}
                </div>
                {!showForm && openTasks.length > 0 && (
                  <button type="button" className="btn pri sm" onClick={openForm} data-testid="manual-open">+ Study block байрлуулах</button>
                )}
              </div>
            }
          />
        </>
      )}

      <section className="card" aria-labelledby="tl">
        <div className="between wrap">
          <h2 id="tl">Даалгаврууд</h2>
          <div className="filters">
            <input type="search" placeholder="Хайх…" aria-label="Даалгавар хайх" data-testid="task-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            <select aria-label="Төлөвөөр шүүх" data-testid="task-status-filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="all">Бүгд</option>
              {Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState title="Даалгавар олдсонгүй.">
            <Link className="btn pri sm" to="/tasks/new">Даалгавар нэмэх</Link>
          </EmptyState>
        ) : (
          <>
            <ul className="list" data-testid="task-list">
              {shown.map((t) => (
                <li key={t.id}>
                  <Link className="row-item" to={`/tasks/${t.id}`} data-testid="task-item">
                    <div className="grow"><strong>{t.title}</strong><p className="muted sm">Deadline: {t.deadline} · {spentMinutes(t, mine.blocks)}/{t.estimatedMinutes} мин</p></div>
                    <Badge tone={PRIORITY[t.priority][1]}>{PRIORITY[t.priority][0]}</Badge>
                    <Badge tone="gray">{STATUS[t.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="pager">
              <button type="button" className="btn ghost sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)} data-testid="page-prev" aria-label="Өмнөх хуудас">←</button>
              <span className="muted sm" data-testid="page-info">{cur} / {pages}</span>
              <button type="button" className="btn ghost sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)} data-testid="page-next" aria-label="Дараагийн хуудас">→</button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
