// TML-RESCHED (M04): хоцорсон Study block-ийг шилжүүлэх эсвэл устгах
import { useState } from 'react';
import { TODAY, addDays } from '../lib/dates.js';

export default function MissedBlocksPanel({ blocks, onReschedule, onDelete }) {
  const [date, setDate] = useState(addDays(TODAY, 1));
  const missed = blocks.filter((b) => b.status === 'missed' || (b.status === 'scheduled' && b.date < TODAY));
  if (!missed.length) return null;
  return (
    <div className="card" data-testid="missed-blocks">
      <strong>Хоцорсон Study block</strong>
      <div className="field">
        <label htmlFor="mb-date">Шилжүүлэх өдөр</label>
        <input id="mb-date" type="date" min={TODAY} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <ul className="list">
        {missed.map((b) => (
          <li key={b.id} className="row-item">
            <span className="grow">{b.date} · {b.start}–{b.end}</span>
            <button type="button" className="btn pri sm" onClick={() => onReschedule(b.id, date)}>Шилжүүлэх</button>
            <button type="button" className="btn ghost sm" onClick={() => onDelete(b.id)}>Устгах</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
