import { test, expect } from '@playwright/test';
import { MEMBER, ADMIN, apiToken, login } from './helpers.js';

// @role — member/admin эрхийн ялгаа (JWT)
test('@role Нэвтрээгүй хэрэглэгч /authenticate руу шилжинэ', async ({ page }) => {
  await page.goto('/planner');
  await expect(page.getByTestId('page-authenticate')).toBeVisible();
});

test('@role Member /admin/shop-д орж чадахгүй', async ({ page }) => {
  await login(page, MEMBER);
  await page.goto('/admin/shop');
  await expect(page.getByTestId('page-admin-shop')).toHaveCount(0);
  await expect(page.getByTestId('page-dashboard')).toBeVisible();
});

test('@role Admin /admin/shop-д орж бараа нэмнэ', async ({ page }) => {
  await login(page, ADMIN);
  await page.goto('/admin/shop');
  await expect(page.getByTestId('page-admin-shop')).toBeVisible();
  await expect(page.getByTestId('shop-form')).toBeVisible();
});

test('@role Reload хийхэд нэвтрэлт хадгалагдана', async ({ page }) => {
  await login(page, MEMBER);
  await page.goto('/planner');
  await page.reload();
  await expect(page.getByTestId('page-planner')).toBeVisible();
});

test('@role API: токенгүй бол 401, member админ endpoint-д 403', async ({ request }) => {
  expect((await request.get('/api/tasks')).status()).toBe(401);
  const headers = await apiToken(request, MEMBER);
  expect((await request.get('/api/admin/shop/items', { headers })).status()).toBe(403);
  expect((await request.get('/api/admin/shop/items', { headers: await apiToken(request, ADMIN) })).status()).toBe(200);
});
