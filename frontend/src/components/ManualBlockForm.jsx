import { useEffect, useRef } from 'react';
import { DAY_NAMES, isDate, weekday } from '../lib/dates.js';

export default function ManualBlockForm({ tasks, minDate, value, onChange, onSubmit, onCancel, error, focusKey }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!focusKey || !ref.current) return;
    ref.current.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    ref.current.querySelector(value.taskId ? '[name="start"]' : '[name="taskId"]')?.focus({ preventScroll: true });
  }, [focusKey]);

  const task = tasks.find((t) => t.id === value.taskId);
  const afterDeadline = task && value.date && task.deadline && value.date > task.deadline;
  const dayName = isDate(value.date) ? DAY_NAMES[weekday(value.date)] : '';

  const submit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section className="card" aria-labelledby="manual-h" ref={ref} data-testid="manual-block">
      <div className="between">
        <h2 id="manual-h">Study block өөрөө байрлуулах</h2>
        {onCancel && (
          <button type="button" className="btn ghost sm" onClick={onCancel} data-testid="manual-close">Болих</button>
        )}
      </div>
      <p className="muted sm m02-manual-hint">
        Календарийн сул хэсэг дээр дарах (← → товчоор дараагийн 7 хоногууд руу гүйлгэнэ) эсвэл өдөр, цагаа энд оруулна уу.
      </p>

      {tasks.length === 0 ? (
        <p className="muted" data-testid="manual-no-tasks">Байрлуулах дуусаагүй даалгавар алга.</p>
      ) : (
        <form className="m02-manual-form" onSubmit={submit} noValidate>
          <label>
            <span>Даалгавар</span>
            <select
              name="taskId"
              data-testid="manual-task"
              value={value.taskId}
              onChange={(e) => onChange({ taskId: e.target.value })}
            >
              <option value="">— Сонгох —</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.title} (deadline {t.deadline})</option>
              ))}
            </select>
          </label>
          <label>
            <span>Өдөр{dayName && ` (${dayName})`}</span>
            <input
              type="date"
              name="date"
              data-testid="manual-date"
              min={minDate}
              value={value.date}
              onChange={(e) => onChange({ date: e.target.value })}
            />
          </label>
          <label>
            <span>Эхлэх</span>
            <input type="time" name="start" step="900" data-testid="manual-start" value={value.start} onChange={(e) => onChange({ start: e.target.value })} />
          </label>
          <label>
            <span>Дуусах</span>
            <input type="time" name="end" step="900" data-testid="manual-end" value={value.end} onChange={(e) => onChange({ end: e.target.value })} />
          </label>
          <button type="submit" className="btn pri" data-testid="manual-add">Нэмэх</button>
        </form>
      )}

      {afterDeadline && !error && (
        <p className="muted sm" data-testid="manual-warn">⚠ Сонгосон өдөр даалгаврын deadline-аас ({task.deadline}) хойш байна.</p>
      )}
      {error && <p className="banner-error" role="alert" data-testid="manual-error">{error}</p>}
    </section>
  );
}
