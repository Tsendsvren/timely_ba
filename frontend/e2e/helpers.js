export const MEMBER = { email: 'bolormaa@must.edu.mn', password: 'Secret123' };
export const ADMIN = { email: 'admin@must.edu.mn', password: 'Admin1234' };

export async function login(page, { email, password }) {
  await page.goto('/authenticate');
  await page.getByTestId('field-email').fill(email);
  await page.getByTestId('field-password').fill(password);
  await page.getByTestId('submit').click();
  await page.getByTestId('user-name').first().waitFor({ state: 'attached' });
}

export const daysFromNow = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

// /api руу гарсан хүсэлтүүдийг "METHOD /path status" хэлбэрээр бүртгэнэ
export function trackApi(page) {
  const calls = [];
  page.on('response', (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith('/api/')) calls.push(`${r.request().method()} ${pathname} ${r.status()}`);
  });
  return calls;
}

export async function apiToken(request, { email, password }) {
  const res = await request.post('/api/auth/login', { data: { email, password } });
  return { Authorization: `Bearer ${(await res.json()).token}` };
}
