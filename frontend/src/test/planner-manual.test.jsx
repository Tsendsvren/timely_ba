import { describe, it, expect } from 'vitest';
import { screen, within, fireEvent, render, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { AppProvider, useApp } from '../store/AppContext.jsx';
import userEvent from '@testing-library/user-event';
import { renderApp } from './helpers.jsx';
import { TODAY, addDays, weekStart } from '../lib/dates.js';

const SUNDAY = addDays(weekStart(TODAY), 6);
const NEXT_WED = addDays(weekStart(TODAY), 9);

async function openForm() {
  await userEvent.click(screen.getByTestId('manual-open'));
  return screen.getByTestId('manual-block');
}
const setDate = (form, d) => fireEvent.change(within(form).getByTestId('manual-date'), { target: { value: d } });
const setStart = (form, t) => fireEvent.change(within(form).getByTestId('manual-start'), { target: { value: t } });

describe('TML-PLAN — Study block-ийг өөрөө байрлуулах', () => {
  it('форм анхнаасаа хаалттай, товч дарахад нээгдэнэ', async () => {
    renderApp('/planner', 'U01');
    expect(screen.queryByTestId('manual-block')).not.toBeInTheDocument();
    await openForm();
    expect(screen.getByTestId('manual-block')).toBeInTheDocument();
  });

  it('энэ 7 хоногийн Ням гарагт нэмээд форм хаагдана', async () => {
    renderApp('/planner', 'U01');
    const form = await openForm();
    await userEvent.selectOptions(within(form).getByTestId('manual-task'), 'T03');
    setDate(form, SUNDAY);
    setStart(form, '15:00');
    // T03 = 120 мин → дуусах цаг автоматаар 17:00
    expect(within(form).getByTestId('manual-end')).toHaveValue('17:00');
    await userEvent.click(within(form).getByTestId('manual-add'));

    expect(screen.getByTestId('planner-msg')).toHaveTextContent('Study block нэмэгдлээ');
    expect(screen.queryByTestId('manual-block')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('cal-col-6')).getByText(/Study: Дискрет математикийн бие даалт/)).toBeInTheDocument();
  });

  it('дараагийн 7 хоногийн өдөрт нэмэхэд календарь тэр 7 хоног руу шилжинэ', async () => {
    renderApp('/planner', 'U01');
    const label = screen.getByTestId('week-label').textContent;
    const form = await openForm();
    await userEvent.selectOptions(within(form).getByTestId('manual-task'), 'T03');
    setDate(form, NEXT_WED);
    expect(screen.getByTestId('week-label').textContent).not.toBe(label);
    setStart(form, '18:00');
    await userEvent.click(within(form).getByTestId('manual-add'));
    expect(within(screen.getByTestId('cal-col-2')).getByText(/Study: Дискрет/)).toBeInTheDocument();
  });

  it('7 хоногоор урагш/хойш гүйлгэнэ, энэ 7 хоногоос өмнө очихгүй', async () => {
    renderApp('/planner', 'U01');
    expect(screen.getByTestId('week-prev')).toBeDisabled();
    const label = screen.getByTestId('week-label').textContent;
    await userEvent.click(screen.getByTestId('week-next'));
    await userEvent.click(screen.getByTestId('week-next'));
    expect(screen.getByTestId('week-label').textContent).not.toBe(label);
    await userEvent.click(screen.getByTestId('week-today'));
    expect(screen.getByTestId('week-label').textContent).toBe(label);
  });

  it('өнгөрсөн өдөрт нэмж болохгүй', async () => {
    renderApp('/planner', 'U01');
    const form = await openForm();
    await userEvent.selectOptions(within(form).getByTestId('manual-task'), 'T03');
    setDate(form, addDays(TODAY, -2));
    setStart(form, '15:00');
    await userEvent.click(within(form).getByTestId('manual-add'));
    expect(screen.getByTestId('manual-error')).toHaveTextContent('Өнгөрсөн өдөрт');
  });

  it('өнгөрсөн өдрийн багана дээр дарахад форм нээгдэхгүй', () => {
    renderApp('/planner', 'U01');
    fireEvent.click(screen.getByTestId('cal-col-0'));
    expect(screen.queryByTestId('manual-block')).not.toBeInTheDocument();
  });

  it('ирээдүйн өдрийн багана дээр дарахад форм нээгдэж өдөр орно', () => {
    renderApp('/planner', 'U01');
    fireEvent.click(screen.getByTestId('cal-col-6'));
    expect(screen.getByTestId('manual-date')).toHaveValue(SUNDAY);
  });

  it('давхацсан цагт нэмэхэд алдаа харуулна', async () => {
    renderApp('/planner', 'U01');
    const form = await openForm();
    await userEvent.selectOptions(within(form).getByTestId('manual-task'), 'T02');
    setDate(form, TODAY);
    setStart(form, '11:00');
    await userEvent.click(within(form).getByTestId('manual-add'));
    expect(screen.getByTestId('manual-error')).toHaveTextContent('Энэ цагт өөр үйл ажиллагаа байна');
  });

  it('даалгавар сонгоогүй бол алдаа', async () => {
    renderApp('/planner', 'U01');
    await openForm();
    await userEvent.click(screen.getByTestId('manual-add'));
    expect(screen.getByTestId('manual-error')).toHaveTextContent('Даалгавраа сонгоно уу');
  });

  it('бүх даалгавар товлогдвол санал болгох хэсэг алга болно', () => {
    renderApp('/planner', 'U01');
    // U01-ийн бүх дуусаагүй даалгаварт ирээдүйн блок байгаа тул санал хэрэггүй
    expect(screen.queryByText('Санал болгосон Study block')).not.toBeInTheDocument();
  });
});

function Probe({ onReady }) {
  onReady(useApp());
  return null;
}
function renderPlannerWithApp() {
  const ref = {};
  render(
    <MemoryRouter initialEntries={['/planner']}>
      <AppProvider initialUserId="U01">
        <Probe onReady={(app) => { ref.app = app; }} />
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  return ref;
}

describe('TML-PLAN — Санал болгох: дууссан block-ийг тооцно', () => {
  it('дууссан block хугацааг бүрэн нөхвөл санал гарахгүй, дутуу бол үлдсэн хугацаагаар гарна', () => {
    const ref = renderPlannerWithApp();
    let task;
    act(() => {
      task = ref.app.actions.addTask({ title: 'dht', deadline: addDays(TODAY, 3), priority: 'med', estimatedMinutes: 120 }).task;
    });
    // Шинэ 120 мин даалгаварт санал гарна
    expect(within(screen.getByTestId('suggestions')).getByText(/dht/)).toBeInTheDocument();

    // 60 мин block дуусгавал → үлдсэн 60 мин-ээр санал
    act(() => {
      const b = ref.app.actions.addBlock({ taskId: task.id, date: TODAY, start: '18:00', end: '19:00' }).block;
      ref.app.actions.updateBlock(b.id, { status: 'done' });
    });
    const sug = within(screen.getByTestId('suggestions')).getByText(/dht/).closest('li');
    const [s0, e0] = sug.querySelector('strong').textContent.split(' ')[1].split('–');
    const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    expect(mins(e0) - mins(s0)).toBe(60);

    // Дахиад 60 мин дуусгавал хугацаа бүрэн нөхөгдөж санал алга болно
    act(() => {
      const b = ref.app.actions.addBlock({ taskId: task.id, date: addDays(TODAY, 2), start: '19:00', end: '20:00' }).block;
      ref.app.actions.updateBlock(b.id, { status: 'done' });
    });
    expect(screen.queryByText('Санал болгосон Study block')).not.toBeInTheDocument();
  });
});
