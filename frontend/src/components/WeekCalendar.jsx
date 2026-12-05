import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toMin, toHHMM } from '../lib/dates.js';
import { DAY_START, DAY_END } from '../lib/scheduler.js';

const PX_PER_HOUR = 56;
const SNAP_MIN = 30;

const LEGEND = [
  ['Хичээл', 'blu'],
  ['Study block', 'pri'],
  ['Дууссан', 'grn'],
  ['Гадуурх ачаалал', 'amb'],
  ['Хоцорсон', 'red'],
];

/**
 * days: [{ d, n, isToday, items: [{ key, s, e, t, sub?, tone, to? }] }]  — sub: хичээлийн анги · хэлбэр
 * onPick?: (date, 'HH:MM') => void — баганын сул хэсэг дээр дарахад тухайн өдөр, цагийг (30 мин-аар тоймлож) буцаана
 * picked?: { date, start, end } — сонгогдсон цагийг календарь дээр тойруулж харуулна
 * toolbar?: календарийн дээд талд харуулах элемент (7 хоног гүйлгэх товчнууд гэх мэт)
 * day.isPast — өнгөрсөн өдөрт block байрлуулахгүй
 */
export default function WeekCalendar({ days, onPick, picked, toolbar }) {
  const todayIdx = days.findIndex((d) => d.isToday);
  // Тор нь 08:00–21:00, гэхдээ түүнээс гадуурх үйл ажиллагаа байвал (жишээ нь 07:00 гүйлт) өргөснө
  const all = days.flatMap((d) => d.items);
  const gridStart = Math.min(DAY_START, ...all.map((it) => Math.floor(toMin(it.s) / 60) * 60));
  const gridEnd = Math.max(DAY_END, ...all.map((it) => Math.ceil(toMin(it.e) / 60) * 60));
  const HEIGHT = ((gridEnd - gridStart) / 60) * PX_PER_HOUR;
  const HOURS = Array.from({ length: (gridEnd - gridStart) / 60 + 1 }, (_, i) => gridStart + i * 60);
  const yOf = (m) => ((Math.min(gridEnd, Math.max(gridStart, m)) - gridStart) / 60) * PX_PER_HOUR;
  const [active, setActive] = useState(Math.max(0, todayIdx));

  // Багана дээр дарсан байрлалаас цагийг тооцно
  const pickAt = (day, e) => {
    if (!onPick || day.isPast) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const raw = gridStart + (y / PX_PER_HOUR) * 60;
    const m = Math.min(gridEnd - SNAP_MIN, Math.max(gridStart, Math.floor(raw / SNAP_MIN) * SNAP_MIN));
    onPick(day.d, toHHMM(m));
  };
  const pickKey = (day, e) => {
    if (!onPick || day.isPast || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    onPick(day.d, null);
  };

  return (
    <section className="card" data-testid="week-calendar" aria-label="7 хоногийн календарь">
      {toolbar}
      <div className="m02-daytabs" role="tablist" aria-label="Өдөр сонгох">
        {days.map((day, i) => (
          <button key={day.d} type="button" role="tab" aria-selected={i === active} onClick={() => setActive(i)}>
            {day.n}
            <b>{day.d.slice(8)}</b>
          </button>
        ))}
      </div>

      <div className="m02-cal-scroll">
        <div className="m02-cal-grid">
          <div className="m02-cal-spacer" />
          {days.map((day) => (
            <h3 key={day.d} className={'m02-cal-dayhead' + (day.isToday ? ' is-today' : '')}>
              <small>{day.n}</small>
              <b>{day.d.slice(8)}</b>
            </h3>
          ))}

          <div className="m02-cal-times" style={{ height: HEIGHT }} aria-hidden="true">
            {HOURS.map((m) => (
              <span key={m} className="m02-cal-time" style={{ top: yOf(m) }}>
                {String(m / 60).padStart(2, '0')}:00
              </span>
            ))}
          </div>

          {days.map((day, i) => (
            <div
              key={day.d}
              className={'m02-cal-col' + (day.isToday ? ' is-today' : '') + (i === active ? ' is-active' : '') + (onPick && !day.isPast ? ' is-pickable' : '') + (day.isPast ? ' is-past' : '')}
              style={{ height: HEIGHT }}
              data-testid={`cal-col-${i}`}
              {...(onPick && !day.isPast ? {
                onClick: (e) => pickAt(day, e),
                onKeyDown: (e) => pickKey(day, e),
                role: 'button',
                tabIndex: 0,
                'aria-label': `${day.n} ${day.d.slice(8)}-нд Study block байрлуулах`,
                title: 'Дарж Study block байрлуулах',
              } : {})}
            >
              {HOURS.slice(1, -1).map((m) => (
                <div key={m} className="m02-cal-line" style={{ top: yOf(m) }} />
              ))}
              {day.items.length === 0 && <p className="m02-cal-free">Сул</p>}
              {picked && picked.date === day.d && picked.start && picked.end && toMin(picked.end) > toMin(picked.start) && (
                <div
                  className="m02-ev m02-ev-picked"
                  data-testid="cal-picked"
                  style={{ top: yOf(toMin(picked.start)) + 1, height: Math.max(24, yOf(toMin(picked.end)) - yOf(toMin(picked.start)) - 3) }}
                  aria-hidden="true"
                >
                  <strong className="m02-ev-title">Шинэ block</strong>
                  <span className="m02-ev-time">{picked.start}–{picked.end}</span>
                </div>
              )}

              {day.items.map((it) => {
                const top = yOf(toMin(it.s));
                const h = Math.max(24, yOf(toMin(it.e)) - top - 3);
                const body = (
                  <>
                    <strong className="m02-ev-title">{it.t}</strong>
                    {it.sub && <span className="m02-ev-sub" data-testid="cal-ev-sub">{it.sub}</span>}
                    {h >= (it.sub ? 64 : 40) && <span className="m02-ev-time">{it.s}–{it.e}</span>}
                  </>
                );
                const props = {
                  className: `m02-ev ${it.tone}`,
                  style: { top: top + 1, height: h },
                  title: `${it.t}${it.sub ? ` (${it.sub})` : ''} ${it.s}–${it.e}`,
                  // Байгаа үйл ажиллагаа дээр дарахад шинэ block байрлуулахгүй
                  onClick: (e) => e.stopPropagation(),
                };
                return it.to ? (
                  <Link key={it.key} to={it.to} {...props}>{body}</Link>
                ) : (
                  <div key={it.key} {...props}>{body}</div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="m02-legend">
        {LEGEND.map(([label, tone]) => (
          <span key={tone}><i style={{ background: `var(--${tone})` }} />{label}</span>
        ))}
      </div>
    </section>
  );
}
