import { describe, it, expect } from 'vitest';
import { screen, render, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { AppProvider, useApp } from '../store/AppContext.jsx';
import { spentMinutes } from '../lib/progress.js';

function Probe({ onReady }) {
  onReady(useApp());
  return null;
}
function renderAt(path) {
  const ref = {};
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider initialUserId="U01">
        <Probe onReady={(app) => { ref.app = app; }} />
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  return ref;
}

describe('Даалгавар ↔ Study block холбоос', () => {
  it('даалгавар дуусгахад товлогдсон block-ууд цуцлагдаж, дууссан/хоцорсон нь үлдэнэ', () => {
    const ref = renderAt('/planner');
    const before = ref.app.mine.blocks.filter((b) => b.taskId === 'T01');
    expect(before.some((b) => b.status === 'scheduled')).toBe(true);
    let r;
    act(() => { r = ref.app.actions.completeTask('T01'); });
    const after = ref.app.mine.blocks.filter((b) => b.taskId === 'T01');
    expect(r.cancelledBlocks).toBe(before.filter((b) => b.status === 'scheduled').length);
    expect(after.every((b) => b.status !== 'scheduled')).toBe(true);
    expect(after.length).toBe(before.length - r.cancelledBlocks);
  });

  it('зарцуулсан хугацаа дууссан block-ийг тоолно (focus-тэй давхардуулахгүй)', () => {
    const blocks = [
      { taskId: 'a', status: 'done', start: '08:00', end: '09:00' },
      { taskId: 'a', status: 'done', start: '10:00', end: '10:30' },
      { taskId: 'a', status: 'scheduled', start: '12:00', end: '13:00' },
    ];
    expect(spentMinutes({ id: 'a', actualMinutes: 0 }, blocks)).toBe(90);
    expect(spentMinutes({ id: 'a', actualMinutes: 120 }, blocks)).toBe(120);
  });

  it('Dashboard: block дуусгаж хугацаа нөхөгдвөл даалгавар дуусгахыг санал болгоно', async () => {
    const ref = renderAt('/');
    // T01 = 90 мин, өнөөдрийн B01 = 11:00–12:30 (90 мин)
    const row = screen.getByText('Study block: Өгөгдлийн сангийн лаб 3 — тайлан').closest('li');
    await userEvent.click(within(row).getByRole('button', { name: 'Дууссан' }));
    expect(screen.getByTestId('ask-complete')).toHaveTextContent('Даалгаврыг дуусгах уу?');
    await userEvent.click(screen.getByTestId('ask-complete-yes'));
    expect(ref.app.mine.tasks.find((t) => t.id === 'T01').status).toBe('completed');
    expect(screen.getByTestId('dash-notice')).toHaveTextContent('дууссан');
    expect(screen.queryByTestId('ask-complete')).not.toBeInTheDocument();
  });

  it('Planner-ийн жагсаалтад дууссан block-ийн хугацаа харагдана', () => {
    const ref = renderAt('/planner');
    act(() => { ref.app.actions.updateBlock('B01', { status: 'done' }); });
    const item = screen.getByText('Өгөгдлийн сангийн лаб 3 — тайлан', { selector: 'strong' }).closest('a');
    expect(item).toHaveTextContent('90/90 мин');
  });
});

describe('Дууссан даалгаврын block-ийг буцаах', () => {
  it('даалгавар дууссан бол "Буцаах" товч харагдахгүй, action ч татгалзана', async () => {
    const ref = renderAt('/');
    const row = () => screen.getByText('Study block: Өгөгдлийн сангийн лаб 3 — тайлан').closest('li');
    await userEvent.click(within(row()).getByRole('button', { name: 'Дууссан' }));
    // Даалгавар дуусаагүй үед буцааж болно
    expect(within(row()).getByRole('button', { name: /дуусаагүй болгох/ })).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('ask-complete-yes'));
    expect(within(row()).queryByRole('button', { name: /дуусаагүй болгох/ })).not.toBeInTheDocument();

    let r;
    act(() => { r = ref.app.actions.updateBlock('B01', { status: 'scheduled' }); });
    expect(r.error).toMatch(/буцаах боломжгүй/);
    expect(ref.app.mine.blocks.find((b) => b.id === 'B01').status).toBe('done');
  });
});
