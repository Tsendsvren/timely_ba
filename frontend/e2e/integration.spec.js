import { test, expect } from '@playwright/test';
import { ADMIN, MEMBER, daysFromNow, login } from './helpers.js';

// @integration — UI → REST API → MongoDB бүтэн урсгал
test('@integration Шинэ оюутан: бүртгүүлэх → даалгавар → дуусгаж оноо авах → дахин нэвтрэхэд хадгалагдсан', async ({ page }, info) => {
  const email = `e2e-${info.project.name}-${Date.now()}@must.edu.mn`;
  await page.goto('/authenticate');
  await page.getByTestId('auth-mode-signup').click();
  await page.getByTestId('field-name').fill('Туршилт Оюутан');
  await page.getByTestId('field-email').fill(email);
  await page.getByTestId('field-password').fill('Secret123');
  await page.getByTestId('field-confirm').fill('Secret123');
  await page.getByTestId('submit').click();
  await page.getByTestId('user-name').first().waitFor({ state: 'attached' });

  await page.goto('/tasks/new');
  await page.getByLabel('Гарчиг').fill('Integration даалгавар');
  await page.getByLabel('Deadline').fill(daysFromNow(10));
  await page.getByRole('button', { name: 'Нэмэх' }).click();
  await expect(page.getByTestId('page-planner')).toBeVisible();

  await page.reload(); // серверээс дахин уншина
  await page.getByTestId('task-search').fill('Integration даалгавар');
  await page.getByTestId('task-item').click();
  await page.getByTestId('complete-task').click();
  await expect(page.getByTestId('page-planner')).toContainText('+');

  await page.goto('/profile');
  await expect(page.getByTestId('points-log')).toContainText('+');
  await page.getByRole('button', { name: 'Гарах' }).last().click();
  await expect(page.getByTestId('page-authenticate')).toBeVisible();

  await login(page, { email, password: 'Secret123' });
  await page.goto('/profile');
  await expect(page.getByTestId('points-log')).toContainText('+');
});

test('@integration Админ зурагтай бараа нэмэх → оюутан худалдаж авах → үлдэгдэл хасагдах', async ({ page }, info) => {
  const name = `E2E малгай ${info.project.name}`;
  await login(page, ADMIN);
  await page.goto('/admin/shop');
  await page.getByTestId('field-name').fill(name);
  await page.getByTestId('field-pricePoints').fill('100');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpFbQAAAABJRU5ErkJggg==', 'base64');
  await page.getByTestId('image-input').setInputFiles({ name: 'hat.png', mimeType: 'image/png', buffer: png });
  const preview = page.getByAltText('Хуулсан зураг');
  await expect(preview).toBeVisible();
  expect((await page.request.get(await preview.getAttribute('src'))).status()).toBe(200);
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('admin-msg')).toContainText('нэмэгдлээ');

  await page.evaluate(() => sessionStorage.clear());
  await login(page, MEMBER);
  await page.goto('/gamification/shop');
  const balance = page.getByTestId('balance');
  const before = Number(await balance.textContent());
  await page.getByTestId('shop-search').fill(name);
  await page.getByTestId('shop-item').getByRole('button', { name: 'Авах' }).click();
  await expect(page.getByTestId('shop-ok')).toBeVisible();
  await expect(balance).toHaveText(String(before - 100));
  await page.reload();
  await expect(balance).toHaveText(String(before - 100));
});

test('@integration API алдаа: серверийн алдааг харуулна', async ({ page }) => {
  await login(page, MEMBER);
  await page.goto('/tasks/new');
  await page.route('**/api/tasks', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Серверийн алдаа"}' })
    : route.continue()));
  await page.getByLabel('Гарчиг').fill('Алдаатай');
  await page.getByLabel('Deadline').fill(daysFromNow(5));
  await page.getByRole('button', { name: 'Нэмэх' }).click();
  await expect(page.getByTestId('api-error')).toContainText('Серверийн алдаа');
  await expect(page.getByTestId('page-task-new')).toBeVisible();
});
