import { test, expect } from '@playwright/test';
import { daysFromNow } from './helpers.js';

// @integration — модуль бүрийн бичих үйлдэл API-аар хадгалагдаж, reload-ын дараа үлдэнэ
let errors;

test.beforeEach(async ({ page }, info) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/authenticate');
  await page.getByTestId('auth-mode-signup').click();
  await page.getByTestId('field-name').fill('Модуль Тест');
  await page.getByTestId('field-email').fill(`mod-${info.project.name}-${info.testId}-${Date.now()}@must.edu.mn`);
  await page.getByTestId('field-password').fill('Secret123');
  await page.getByTestId('field-confirm').fill('Secret123');
  await page.getByTestId('submit').click();
  await page.getByTestId('user-name').first().waitFor({ state: 'attached' });
});

test.afterEach(() => expect(errors).toEqual([]));

async function addTask(page, title) {
  await page.goto('/tasks/new');
  await page.getByLabel('Гарчиг').fill(title);
  await page.getByLabel('Deadline').fill(daysFromNow(7));
  await page.getByRole('button', { name: 'Нэмэх' }).click();
  await expect(page.getByTestId('page-planner')).toBeVisible();
}

test('@integration Гадуурх ачаалал болон хичээлийн хуваарь', async ({ page }) => {
  await page.goto('/commitments');
  await page.getByTestId('field-title').fill('Бокс дасгал');
  await page.getByTestId('day-2').click();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('commit-msg')).toContainText('нэмэгдлээ');
  await page.reload();
  await expect(page.getByTestId('commitment-item')).toContainText('Бокс дасгал');
  await page.getByRole('button', { name: 'Бокс дасгал устгах' }).click();
  await expect(page.getByTestId('commitment-item')).toHaveCount(0);

  await page.goto('/lessons');
  await page.getByTestId('field-title').fill('Физик');
  await page.getByTestId('field-room').fill('А-301');
  await page.getByTestId('lesson-day-1').click();
  await page.getByTestId('field-start').fill('10:00');
  await page.getByTestId('field-end').fill('11:30');
  await page.getByTestId('lesson-submit').click();
  await expect(page.getByTestId('lesson-msg')).toContainText('нэмэгдлээ');
  await page.reload();
  await expect(page.getByTestId('lesson-item')).toContainText('Физик');
  await page.getByRole('button', { name: 'Физик устгах' }).click();
  await expect(page.getByTestId('lesson-item')).toHaveCount(0);
});

test('@integration Дүн болон GPA зорилго', async ({ page }) => {
  await page.goto('/grades');
  await page.getByTestId('field-courseName').fill('Статистик');
  await page.getByTestId('course-form').getByRole('button', { name: 'Нэмэх' }).click();
  await expect(page.getByTestId('course-select')).toContainText('Статистик');
  await page.getByTestId('field-attendance').fill('9');
  await page.getByTestId('field-lab').fill('27');
  await page.getByTestId('field-quiz').fill('25');
  await page.getByTestId('save-grade').click();
  await expect(page.getByTestId('grade-msg')).toContainText('Хадгалагдлаа');
  await page.reload();
  await expect(page.getByTestId('field-lab')).toHaveValue('27');

  await page.goto('/gpa-goal');
  await page.getByTestId('gpa-0').fill('3.2');
  await page.getByTestId('cr-0').fill('15');
  await page.getByTestId('target').fill('3.4');
  await page.getByTestId('save-gpa').click();
  await expect(page.getByTestId('gpa-msg')).toContainText('Хадгалагдлаа');
  await page.reload();
  await expect(page.getByTestId('current-gpa')).toHaveText('3.20');
  await expect(page.getByTestId('target')).toHaveValue('3.4');
});

test('@integration Planner, Focus Timer, Dashboard', async ({ page }) => {
  await addTask(page, 'Фокус даалгавар');
  await page.goto('/focus-timer');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  await page.reload(); // явж буй session сервер дээр
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByTestId('page-dashboard')).toBeVisible();

  for (const [path, id] of [['/planner', 'page-planner'], ['/profile', 'page-profile'], ['/gamification/shop', 'page-shop']]) {
    await page.goto(path);
    await expect(page.getByTestId(id)).toBeVisible();
  }
});
