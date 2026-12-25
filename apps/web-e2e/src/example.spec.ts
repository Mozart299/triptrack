import { test, expect } from '@playwright/test';

test('sends signed-out visitors to sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
});

test('keeps the invite when an email link fails', async ({ page }) => {
  const invite = '/invite/accept?token=abc';
  await page.goto(`/auth/callback?next=${encodeURIComponent(invite)}`);
  await expect(
    page.getByText("couldn't sign you in from that link"),
  ).toBeVisible();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(invite);
});

test('explains a failed password reset link', async ({ page }) => {
  await page.goto('/auth/callback?next=/reset-password');
  await expect(page).toHaveURL(/\/forgot-password/);
  await expect(page.getByText("That reset link didn't work")).toBeVisible();
});
