// API-тай бодит store: JWT, loading / success / error төлөв (fetch-ийг орлуулна)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '../store/AppContext.jsx';
import { setToken } from '../lib/api.js';

const json = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const ME = { id: 'u1', name: 'Болор', email: 'b@must.edu.mn', role: 'member', points: 10, earnedPoints: 10, gpaTarget: 3.5, ownedItems: [], equippedItems: [], pointsLog: [], ownedDetails: [] };
const EMPTY = { tasks: [], total: 0, blocks: [], commitments: [], grades: [], sessions: [], lessons: [], semesters: [], items: [] };

function backend(overrides = {}) {
  return vi.fn((url, init) => {
    const key = `${init.method} ${url.split('?')[0]}`;
    if (overrides[key]) return overrides[key](init);
    if (key === 'GET /api/auth/me') return json({ user: ME });
    if (key === 'POST /api/auth/login') return json({ token: 'jwt-1', user: ME });
    return json(EMPTY);
  });
}

function Probe() {
  const { user, mine, actions } = useApp();
  return (
    <div>
      <span data-testid="who">{user ? user.name : 'зочин'}</span>
      <span data-testid="count">{mine.tasks.length}</span>
      <button onClick={() => actions.login('b@must.edu.mn', 'Secret123')}>login</button>
      <button onClick={() => actions.deleteTask('t1')}>delete</button>
      <button onClick={actions.logout}>logout</button>
    </div>
  );
}

const mount = () => render(<AppProvider><Probe /></AppProvider>);

describe('API store', () => {
  beforeEach(() => setToken(null));
  afterEach(() => vi.unstubAllGlobals());

  it('нэвтрэхэд токеныг хадгалж, дараагийн хүсэлтэд Bearer илгээнэ', async () => {
    const fetch = backend();
    vi.stubGlobal('fetch', fetch);
    mount();
    fireEvent.click(screen.getByText('login'));
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Болор'));
    expect(sessionStorage.getItem('timely.token')).toBe('jwt-1');
    const me = fetch.mock.calls.find(([url]) => url === '/api/auth/me');
    expect(me[1].headers.Authorization).toBe('Bearer jwt-1');
    fireEvent.click(screen.getByText('logout'));
    expect(sessionStorage.getItem('timely.token')).toBeNull();
  });

  it('хадгалсан токентой бол эхлээд loading, дараа нь өгөгдөл', async () => {
    setToken('jwt-1');
    vi.stubGlobal('fetch', backend({ 'GET /api/tasks': () => json({ tasks: [{ id: 't1', deadline: '2026-11-01' }], total: 1 }) }));
    mount();
    expect(screen.getByRole('status')).toHaveTextContent('Ачаалж байна');
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'));
  });

  it('хугацаа дууссан токен (401) бол гаргана', async () => {
    setToken('old');
    vi.stubGlobal('fetch', backend({ 'GET /api/auth/me': () => json({ message: 'Нэвтрэх шаардлагатай' }, 401) }));
    mount();
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('зочин'));
    expect(sessionStorage.getItem('timely.token')).toBeNull();
  });

  it('сервер унтарсан бол алдаа харуулж, дахин оролдох боломжтой', async () => {
    setToken('jwt-1');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервертэй холбогдож чадсангүй');
    vi.stubGlobal('fetch', backend());
    fireEvent.click(screen.getByText('Дахин оролдох'));
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Болор'));
  });

  it('бичих үйлдлийн success болон error төлөв', async () => {
    setToken('jwt-1');
    let fail = false;
    vi.stubGlobal('fetch', backend({ 'DELETE /api/tasks/t1': () => (fail ? json({ message: 'Эрхгүй' }, 403) : json({}, 204)) }));
    mount();
    await screen.findByText('delete');
    fireEvent.click(screen.getByText('delete'));
    expect(await screen.findByTestId('api-success')).toHaveTextContent('устгагдлаа');
    fail = true;
    fireEvent.click(screen.getByText('delete'));
    expect(await screen.findByTestId('api-error')).toHaveTextContent('Эрхгүй');
  });
});
