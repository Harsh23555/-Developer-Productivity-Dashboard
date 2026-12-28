import { expect, test } from '@playwright/test';

test.describe('Developer Productivity Dashboard E2E', () => {
  test('register, create project, create & complete task, view analytics, focus timer, and update settings', async ({
    page,
  }) => {
    const email = `e2e_${Date.now()}@example.com`;

    // 1. Register
    await page.goto('/register');
    await page.getByLabel('Full Name').fill('E2E Developer');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
    await page.getByLabel('Confirm Password').fill('StrongPass123!');
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Create project
    await page.getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL(/\/projects/);
    await page.getByRole('button', { name: /new project/i }).click();
    await page.getByLabel(/project name/i).fill('Internship Task 1');
    await page.getByRole('button', { name: /create project/i }).click();
    await expect(page.getByText('Internship Task 1')).toBeVisible();

    // 3. Create task
    await page.getByRole('link', { name: 'Tasks' }).click();
    await expect(page).toHaveURL(/\/tasks/);
    await page.getByRole('button', { name: /new task/i }).click();
    await page.getByLabel(/title/i).fill('Ship E2E test suite');
    await page.getByLabel(/tags/i).fill('testing, e2e');
    await page.getByRole('button', { name: /create task/i }).click();
    await expect(page.getByText('Ship E2E test suite')).toBeVisible();

    // 4. Complete task
    await page.getByRole('button', { name: /complete ship e2e test suite/i }).click();
    await expect(page.getByText('Completed').first()).toBeVisible();

    // 5. View analytics
    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByText(/How Productivity Score is Calculated/i)).toBeVisible();

    // 6. Focus mode timer
    await page.getByRole('link', { name: 'Focus Mode' }).click();
    await expect(page).toHaveURL(/\/focus/);
    await page.getByRole('button', { name: /start focus/i }).click();
    await expect(page.getByRole('button', { name: /pause/i })).toBeVisible();
    await page.getByRole('button', { name: /reset timer/i }).click();

    // 7. Update settings
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByLabel('Daily Task Goal').fill('6');
    await page.getByRole('button', { name: /save preferences/i }).click();
    await expect(page.getByText(/preferences saved/i)).toBeVisible();
  });
});
