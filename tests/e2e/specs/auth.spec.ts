import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectAccessible, runKey, test } from '../fixtures.js';
import { createKey, revokeKey } from '../support/keys.js';

const signIn = async (page: Page, key: string) => {
  await page.getByLabel('API key').fill(key);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

test.describe('Signing in', () => {
  test('the login page is accessible', { tag: '@A11Y-04' }, async ({ page }) => {
    await page.goto('/login');
    await expectAccessible(page);
  });

  test(
    'redirects to the login page with a typed body (ZAP 10019)',
    { tag: '@E2E-01' },
    async ({ request }) => {
      const redirect = await request.get('/memories', { maxRedirects: 0 });
      expect(redirect.status()).toBe(307);
      expect(redirect.headers().location).toMatch(/\/login\?next=%2Fmemories$/);
      expect(redirect.headers()['content-type']).toMatch(/^text\/plain/);
    },
  );

  test(
    'sends visitors to the login page and back to where they were going',
    { tag: '@E2E-01' },
    async ({ page }) => {
      await page.goto('/memories?type=user');
      await expect(page).toHaveURL(/\/login\?next=/);

      await signIn(page, runKey());

      await expect(page).toHaveURL(/\/memories\?type=user$/);
    },
  );

  test(
    'keeps the key in an httpOnly, SameSite=Strict cookie out of JavaScript reach',
    { tag: '@E2E-02' },
    async ({ page, context }) => {
      await page.goto('/login');
      await signIn(page, runKey());
      await expect(page.getByRole('heading', { level: 1, name: 'Memories' })).toBeVisible();

      const session = (await context.cookies()).find(
        (cookie) => cookie.name === 'mindbridge_session',
      );
      expect(session).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' });
      expect(await page.evaluate(() => document.cookie)).not.toContain('mindbridge_session');
    },
  );

  test.describe('rejects', { tag: '@E2E-03' }, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login');
    });

    test('a value that is not an API key', async ({ page }) => {
      await signIn(page, 'not-a-key');
      await expect(page.getByText('does not look like a Mindbridge API key')).toBeVisible();
      await expect(page.getByLabel('API key')).toHaveAttribute('aria-invalid', 'true');
      await expect(page).toHaveURL(/\/login/);
    });

    test('a well-formed key the API does not know', async ({ page }) => {
      await signIn(page, `mb_${'A'.repeat(43)}`);
      await expect(page.getByText('not valid or has been revoked')).toBeVisible();
    });
  });

  test(
    'never redirects off-site after signing in',
    { tag: '@E2E-04' },
    async ({ page, baseURL }) => {
      await page.goto('/login?next=https://evil.example/phish');
      await signIn(page, runKey());
      await expect(page).toHaveURL(`${baseURL ?? ''}/memories`);
    },
  );

  test('signing out ends the session', { tag: '@E2E-05' }, async ({ page }) => {
    await page.goto('/login');
    await signIn(page, runKey());
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/memories');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test(
    'a revoked key ends the session with an explanation',
    { tag: '@E2E-05' },
    async ({ page }) => {
      const name = `e2e-revoked-${randomUUID()}`;
      await page.goto('/login');
      await signIn(page, createKey(name));
      await expect(page.getByRole('heading', { level: 1, name: 'Memories' })).toBeVisible();

      revokeKey(name);
      await page.reload();

      await expect(page).toHaveURL(/\/login\?expired=1$/);
      await expect(page.getByRole('status')).toHaveText(/session ended/);
    },
  );
});
