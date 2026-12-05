import { DAY_NAMES, weekday } from '../lib/dates.js';

/**
 * suggestions: [{ taskId, date, start, end, score, parts, reasons }]  — scheduler.suggestSlots-ийн үр дүн
 *   score — тохиромжийн оноо (deadline-аас хэр өмнө, өдрийн ачаалал, цаг, завсар)
 * titleOf: (taskId) => даалгаврын нэр
 * onAdd: (suggestion) => void  — [Нэмэх] дарахад
 * emptyText: санал байхгүй үед харуулах текст
 */
export default function SuggestionStrip({ suggestions, titleOf, onAdd, emptyText }) {
  return (
    <section className="card" aria-labelledby="sug">
      <h2 id="sug">Санал болгосон Study block</h2>
      {suggestions.length === 0 ? (
        <p className="muted" data-testid="no-suggestions">{emptyText}</p>
      ) : (
        <ul className="chips-row" data-testid="suggestions">
          {suggestions.map((s) => (
            <li key={s.taskId + s.date + s.start} className="suggest">
              <div>
                <strong>{DAY_NAMES[weekday(s.date)]} {s.start}–{s.end}</strong>
                <p className="muted sm">
                  {titleOf(s.taskId)} ·{' '}
                  <span
                    className="m02-score"
                    data-testid="suggest-score"
                    title={
                      s.parts
                        ? `Deadline: ${Math.round(s.parts.deadline * 100)}% · Ачаалал: ${Math.round(s.parts.load * 100)}% · Цаг: ${Math.round(s.parts.time * 100)}% · Завсар: ${Math.round(s.parts.buffer * 100)}%`
                        : undefined
                    }
                  >
                    {Math.round(s.score * 100)}% тохиромжтой
                  </span>
                </p>
                {s.reasons?.length > 0 && (
                  <p className="muted sm m02-reasons" data-testid="suggest-reasons">{s.reasons.join(' · ')}</p>
                )}
              </div>
              <button type="button" className="btn pri sm" onClick={() => onAdd(s)}>Нэмэх</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
