import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import { PageHeader, EmptyState, Badge, Field, Input, Segmented } from '../components/ui.jsx';
import { validateLesson, LESSON_KINDS } from '../lib/validate.js';
import { DAY_NAMES, durationMin, toMin } from '../lib/dates.js';
import '../styles/m02.css';
import { settle } from '../lib/settle.js';


const BLANK = { title: '', kind: 'lecture', room: '', days: [], start: '08:00', end: '09:30' };

export default function Lessons() {
  const { lessons = [], actions } = useApp();
  const [v, setV] = useState(BLANK);
  const [editIds, setEditIds] = useState(null); 
  const [err, setErr] = useState({});
  const [msg, setMsg] = useState(null); 

  
  const groups = useMemo(() => {
    const map = new Map();
    for (const l of lessons) {
      const key = l.group || l.id;
      if (!map.has(key)) map.set(key, { key, title: l.title, kind: l.kind, room: l.room, start: l.start, end: l.end, items: [] });
      map.get(key).items.push(l);
    }
    return [...map.values()]
      .map((g) => ({ ...g, days: g.items.map((l) => l.weekday).sort((a, b) => a - b) }))
      .sort((a, b) => a.days[0] - b.days[0] || toMin(a.start) - toMin(b.start));
  }, [lessons]);

  const weeklyMin = lessons.reduce((t, l) => t + durationMin(l), 0);
  const busiest = DAY_NAMES.map((n, i) => ({ n, c: lessons.filter((l) => l.weekday === i).length }))
    .sort((a, b) => b.c - a.c)[0];

  const set = (k, val) => setV((p) => ({ ...p, [k]: val }));
  const toggleDay = (d) => set('days', v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d]);

  const reset = () => {
    setV({ ...BLANK, days: [] });
    setEditIds(null);
    setErr({});
  };

  const submit = (e) => {
    e.preventDefault();
    const errors = validateLesson(v);
    setErr(errors);
    setMsg(null);
    if (Object.keys(errors).length) return;
    settle(actions.saveLessonGroup(editIds, v), (r) => {
      if (r.error) {
        setErr(r.errors || {});
        setMsg({ text: r.error, ok: false });
        return;
      }
      const warn = r.clashBlocks ? ` · Анхаар: ${r.clashBlocks} товлогдсон Study block энэ хичээлтэй давхцаж байна` : '';
      setMsg({ text: (editIds ? 'Хичээл шинэчлэгдлээ' : 'Хичээл нэмэгдлээ') + warn, ok: !r.clashBlocks });
      reset();
    });
  };

  const edit = (g) => {
    setEditIds(g.items.map((l) => l.id));
    setV({ title: g.title, kind: LESSON_KINDS[g.kind] ? g.kind : 'lecture', room: g.room || '', days: [...g.days], start: g.start, end: g.end });
    setErr({});
    setMsg(null);
  };

  const remove = (g) => {
    settle(actions.deleteLessons(g.items.map((l) => l.id)), (r) => {
      if (r.error) {
        setMsg({ text: r.error, ok: false });
        return;
      }
      if (editIds && g.items.some((l) => editIds.includes(l.id))) reset();
      setMsg({ text: `«${g.title}» хуваариас хасагдлаа`, ok: true });
    });
  };

  return (
    <main className="page" data-testid="page-lessons">
      <PageHeader title="Хичээлийн хуваарь" sub="Лекц, семинар, лабын тогтмол цаг. Энэ цагт Study block санал болгохгүй.">
        <Link className="btn ghost" to="/planner">Цаг төлөвлөгч рүү</Link>
      </PageHeader>

      <div className="two-col wide-left">
        <div className="stack">
          <div className="stats">
            <div className="card stat">
              <span className="muted sm">Хичээл</span>
              <strong data-testid="lesson-count">{groups.length}</strong>
            </div>
            <div className="card stat">
              <span className="muted sm">7 хоногт</span>
              <strong data-testid="lesson-hours">{Math.round((weeklyMin / 60) * 10) / 10} цаг</strong>
            </div>
            <div className="card stat">
              <span className="muted sm">Хамгийн их</span>
              <strong>{busiest && busiest.c ? `${busiest.n} · ${busiest.c}` : '—'}</strong>
            </div>
          </div>

          <section className="card" aria-labelledby="ll">
            <h2 id="ll">Миний хичээлүүд</h2>
            {groups.length === 0 ? (
              <EmptyState title="Хичээлийн хуваарь оруулаагүй байна.">
                Баруун талын формоор лекц, семинараа нэмээрэй.
              </EmptyState>
            ) : (
              <ul className="list" data-testid="lesson-list">
                {groups.map((g) => (
                  <li key={g.key} className="row-item m02-lesson-row" data-testid="lesson-item">
                    <span className="time">{g.start} – {g.end}</span>
                    <span className="bar blu" />
                    <div className="grow">
                      <strong>{g.title}</strong>
                      <p className="muted sm">{g.days.map((d) => DAY_NAMES[d]).join(', ')}{g.room ? ` · ${g.room}` : ''}</p>
                    </div>
                    <Badge tone="blu">{LESSON_KINDS[g.kind] || 'Хичээл'}</Badge>
                    <span className="m02-lesson-actions">
                      <button type="button" className="btn ghost sm" aria-label={`${g.title} засах`} onClick={() => edit(g)}>Засах</button>
                      <button type="button" className="btn ghost sm" aria-label={`${g.title} устгах`} onClick={() => remove(g)}>Устгах</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <form className="card form" onSubmit={submit} noValidate data-testid="lesson-form">
          <h2>{editIds ? 'Хичээл засах' : 'Хичээл нэмэх'}</h2>
          {msg && (
            <p className={msg.ok ? 'notice' : 'banner-error'} role="status" data-testid="lesson-msg">{msg.text}</p>
          )}

          <Field label="Хичээлийн нэр" name="title" error={err.title}>
            <Input name="title" value={v.title} onChange={(e) => set('title', e.target.value)} error={err.title} placeholder="Жишээ: Алгоритм (лекц)" />
          </Field>

          <Field label="Хэлбэр" name="kind" error={err.kind}>
            <Segmented name="kind" value={v.kind} onChange={(val) => set('kind', val)} options={Object.entries(LESSON_KINDS)} />
          </Field>

          <Field label="Анги танхим" name="room" error={err.room}>
            <Input name="room" value={v.room} onChange={(e) => set('room', e.target.value)} error={err.room} placeholder="Жишээ: А-301" />
          </Field>

          <Field label="Гарагууд" name="days" error={err.days}>
            <div className="chips" role="group" aria-label="Гарагууд">
              {DAY_NAMES.map((day, i) => (
                <button
                  type="button"
                  key={day}
                  aria-pressed={v.days.includes(i)}
                  className={'chip' + (v.days.includes(i) ? ' on' : '')}
                  data-testid={`lesson-day-${i}`}
                  onClick={() => toggleDay(i)}
                >
                  {day}
                </button>
              ))}
            </div>
          </Field>

          <div className="row">
            <Field label="Эхлэх" name="start" error={err.start}>
              <Input name="start" type="time" value={v.start} onChange={(e) => set('start', e.target.value)} error={err.start} />
            </Field>
            <Field label="Дуусах" name="end" error={err.end}>
              <Input name="end" type="time" value={v.end} onChange={(e) => set('end', e.target.value)} error={err.end} />
            </Field>
          </div>

          <div className="form-actions">
            {editIds && <button type="button" className="btn ghost" onClick={reset}>Болих</button>}
            <button className="btn pri" type="submit" data-testid="lesson-submit">{editIds ? 'Хадгалах' : 'Нэмэх'}</button>
          </div>
        </form>
      </div>
    </main>
  );
}
