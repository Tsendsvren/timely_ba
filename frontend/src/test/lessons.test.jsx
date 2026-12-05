import { describe, it, expect } from 'vitest';
import { screen, within, fireEvent, render, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { AppProvider, useApp } from '../store/AppContext.jsx';
import { validateLesson } from '../lib/validate.js';
import { suggestSlots } from '../lib/scheduler.js';
import { TODAY, addDays, weekday } from '../lib/dates.js';

function Probe({ onReady }) {
  onReady(useApp());
  return null;
}
function renderAt(path, uid = 'U01') {
  const ref = {};
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider initialUserId={uid}>
        <Probe onReady={(app) => { ref.app = app; }} />
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  return ref;
}
const type = (name, val) => fireEvent.change(screen.getByTestId(`field-${name}`), { target: { value: val } });

describe('Хичээлийн хуваарь — validation', () => {
  it('нэр, гараг, цагийг шалгана', () => {
    const e = validateLesson({ title: ' ', kind: '', room: ' ', days: [], start: '10:00', end: '09:00' });
    expect(e.title).toBeTruthy();
    expect(e.kind).toBe('Хичээлийн хэлбэр сонгоно уу');
    expect(e.room).toBe('Анги танхим оруулна уу');
    expect(e.days).toBeTruthy();
    expect(e.end).toMatch(/хойш/);
    expect(validateLesson({ title: 'Физик', kind: 'seminar', room: 'Б-410', days: [0], start: '08:00', end: '09:30' })).toEqual({});
  });
});

describe('Хичээлийн хуваарь — хуудас', () => {
  it('жишээ хэрэглэгчийн хичээлүүд бүлэглэгдэж харагдана', () => {
    renderAt('/lessons');
    // 8 lesson → 5 хичээл (Дискрет Да,Лх · Өгөгдлийн сан Да,Лх · Алгоритм Мя,Пү · Вэб Пү 13:00 · Вэб Ба 09:00)
    expect(screen.getAllByTestId('lesson-item')).toHaveLength(5);
    const algo = screen.getByText('Алгоритм').closest('li');
    expect(algo).toHaveTextContent('Мя, Пү · А-301');
  });

  it('олон гарагтай хичээл хэлбэртэй нь нэмнэ', async () => {
    const ref = renderAt('/lessons');
    type('title', 'Физик (лекц)');
    await userEvent.click(screen.getByTestId('kind-practice'));
    type('room', 'Б-410');
    await userEvent.click(screen.getByTestId('lesson-day-5'));
    await userEvent.click(screen.getByTestId('lesson-day-6'));
    type('start', '10:00');
    type('end', '11:30');
    await userEvent.click(screen.getByTestId('lesson-submit'));
    expect(screen.getByTestId('lesson-msg')).toHaveTextContent('Хичээл нэмэгдлээ');
    const added = ref.app.lessons.filter((l) => l.title === 'Физик (лекц)');
    expect(added.map((l) => l.weekday)).toEqual([5, 6]);
    expect(added.every((l) => l.kind === 'practice' && l.room === 'Б-410')).toBe(true);
    expect(new Set(added.map((l) => l.group)).size).toBe(1);
    expect(screen.getByText('Физик (лекц)').closest('li')).toHaveTextContent('Бя, Ня · Б-410');
    expect(screen.getByText('Физик (лекц)').closest('li')).toHaveTextContent('Практик');
  });

  it('өөр хичээлтэй давхцвал татгалзана', async () => {
    renderAt('/lessons');
    type('title', 'Давхар');
    type('room', 'А-100');
    await userEvent.click(screen.getByTestId('lesson-day-1'));
    type('start', '09:00');
    type('end', '10:00');
    await userEvent.click(screen.getByTestId('lesson-submit'));
    expect(screen.getByTestId('lesson-msg')).toHaveTextContent('«Алгоритм» (08:30–10:00) хичээлтэй давхцаж байна');
  });

  it('засахад бүлгийн гарагууд солигдоно, өөртэйгөө давхцал гэж үзэхгүй', async () => {
    const ref = renderAt('/lessons');
    await userEvent.click(screen.getByRole('button', { name: 'Алгоритм засах' }));
    await userEvent.click(screen.getByTestId('lesson-day-3')); // Пү-г хасна
    await userEvent.click(screen.getByTestId('lesson-day-2')); // Лх нэмнэ: Дискрет 09:00–10:30-тай давхцана
    await userEvent.click(screen.getByTestId('lesson-submit'));
    expect(screen.getByTestId('lesson-msg')).toHaveTextContent('давхцаж байна');
    await userEvent.click(screen.getByTestId('lesson-day-2')); // Лх-г буцааж хасна
    await userEvent.click(screen.getByTestId('lesson-submit'));
    expect(screen.getByTestId('lesson-msg')).toHaveTextContent('Хичээл шинэчлэгдлээ');
    expect(ref.app.lessons.filter((l) => l.title === 'Алгоритм').map((l) => l.weekday)).toEqual([1]);
  });

  it('анги танхим оруулаагүй бол нэмэхгүй', async () => {
    const ref = renderAt('/lessons');
    const before = ref.app.lessons.length;
    type('title', 'Ангигүй');
    await userEvent.click(screen.getByTestId('lesson-day-6'));
    await userEvent.click(screen.getByTestId('lesson-submit'));
    expect(screen.getByTestId('error-room')).toHaveTextContent('Анги танхим оруулна уу');
    expect(ref.app.lessons.length).toBe(before);
  });

  it('хэлбэр (Лекц, Семинар, Лаб, Практик) сонголттой, анхдагч нь Лекц', () => {
    renderAt('/lessons');
    for (const k of ['lecture', 'seminar', 'lab', 'practice']) expect(screen.getByTestId(`kind-${k}`)).toBeInTheDocument();
    expect(screen.getByTestId('kind-lecture')).toHaveAttribute('aria-pressed', 'true');
  });

  it('устгахад бүх гараг нь хасагдана', async () => {
    const ref = renderAt('/lessons');
    await userEvent.click(screen.getByRole('button', { name: 'Дискрет математик устгах' }));
    expect(ref.app.lessons.some((l) => l.title === 'Дискрет математик')).toBe(false);
    expect(screen.getByTestId('lesson-msg')).toHaveTextContent('хасагдлаа');
  });

  it('товлогдсон Study block-той давхцвал анхааруулна', () => {
    const ref = renderAt('/lessons');
    let r;
    // B01 = өнөөдөр 11:00–12:30
    act(() => { r = ref.app.actions.saveLessonGroup(null, { title: 'Шинэ лекц', kind: 'lecture', room: 'А-1', days: [weekday(TODAY)], start: '11:00', end: '12:00' }); });
    expect(r.ok).toBe(true);
    expect(r.clashBlocks).toBe(1);
  });
});

describe('Хичээлийн хуваарь — бусад хэсэгтэй холбоо', () => {
  it('хуваарь хоосон бол Planner дээр сануулга гарна', () => {
    const ref = renderAt('/planner');
    // U01-д хичээл байгаа тул сануулга гарахгүй
    expect(screen.queryByTestId('no-lessons')).not.toBeInTheDocument();
    act(() => { ref.app.actions.deleteLessons(ref.app.lessons.map((l) => l.id)); });
    expect(screen.getByTestId('no-lessons')).toBeInTheDocument();
  });

  it('нэмсэн хичээлийн цагт Study block санал болгохгүй', () => {
    const ref = renderAt('/planner');
    const sunday = addDays(TODAY, (6 - weekday(TODAY) + 7) % 7);
    act(() => { ref.app.actions.saveLessonGroup(null, { title: 'Ням лекц', kind: 'lecture', room: 'А-1', days: [6], start: '08:00', end: '21:00' }); });
    const ctx = { lessons: ref.app.lessons, commitments: ref.app.mine.commitments, blocks: [] };
    const out = suggestSlots({ id: 'x', estimatedMinutes: 60, deadline: sunday }, ctx, { from: sunday, limit: 3 });
    expect(out).toHaveLength(0);
  });

  it('даалгаврын формд хичээлийн нэрс сонголтоор гарна', () => {
    renderAt('/tasks/new');
    const opts = [...document.querySelectorAll('#tf-course-list option')].map((o) => o.value);
    expect(opts).toEqual(expect.arrayContaining(['Алгоритм', 'Вэб программчлал']));
  });

  it('цаг төлөвлөгчийн календарьт хичээлийн анги, хэлбэр харагдана', () => {
    renderAt('/planner');
    // Пүрэв = cal-col-3: Алгоритм А-301 · Лекц
    const col = screen.getByTestId('cal-col-3');
    const algo = within(col).getByText('Алгоритм').closest('.m02-ev');
    expect(within(algo).getByTestId('cal-ev-sub')).toHaveTextContent('А-301 · Лекц');
  });

  it('цэсэнд "Хичээлийн хуваарь" холбоос байна', () => {
    renderAt('/');
    expect(within(screen.getByTestId('sidebar')).getByRole('link', { name: 'Хичээлийн хуваарь' })).toHaveAttribute('href', '/lessons');
  });
});
