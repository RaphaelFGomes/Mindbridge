import { defineConfig, devices } from '@playwright/test';
import { apiUrl, databaseUrl, httpsWebUrl, sessionFile, webUrl } from './support/env.js';

const isCI = Boolean(process.env.CI);
const port = (url: string) => new URL(url).port;

/**
 * Visual tests drive the browser inside the official Playwright container
 * (scripts/visual-browser.sh), so screenshots are identical on macOS and CI.
 * `<loopback>` makes 127.0.0.1 inside the container reach this machine.
 */
const containerBrowser = {
  connectOptions: {
    wsEndpoint: process.env.PW_SERVER_URL ?? 'ws://127.0.0.1:3100/',
    exposeNetwork: '<loopback>',
  },
};

/**
 * Starts the built API (:4011), the web app (:3011) and https in front of it for
 * WebKit (:3443) unless E2E_WEB_URL points at running ones (then set
 * E2E_HTTPS_WEB_URL too, or leave out the webkit project). The web app runs in
 * production mode (`next start`).
 */
export default defineConfig({
  testDir: './specs',
  // No OS suffix: rendering happens in the container, whatever the host.
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixels: 0 } },
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright', open: 'never' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],
  use: {
    baseURL: webUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Signs in once through the login page and saves the session for the others.
    { name: 'setup', testMatch: /sign-in\.setup\.ts/, use: devices['Desktop Chrome'] },
    {
      name: 'signed-out',
      testMatch: /auth\.spec\.ts/,
      use: devices['Desktop Chrome'],
    },
    {
      name: 'chromium',
      testMatch: /(memories|accessibility|security-headers)\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: sessionFile },
    },
    // The user flows in Firefox and Safari's engine (E2E-14). Accessibility, CSP and
    // screenshots stay on Chromium: they check the app, not the engine. The session
    // signed in on Chromium is just a cookie, valid in any browser. WebKit goes over
    // https: on Linux it drops Secure cookies over http, even on 127.0.0.1.
    {
      name: 'firefox',
      testMatch: /(memories|auth)\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Firefox'], storageState: sessionFile },
    },
    {
      name: 'webkit',
      testMatch: /(memories|auth)\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Safari'],
        baseURL: httpsWebUrl,
        ignoreHTTPSErrors: true,
        storageState: sessionFile,
      },
    },
    // WCAG 1.4.10 reflow (A11Y-07): every page 320 px wide, the width of a 1280 px
    // window zoomed to 400%, with no sideways scrolling (checked by expectAccessible).
    {
      name: 'reflow',
      testMatch: /accessibility\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 320, height: 640 },
        storageState: sessionFile,
      },
    },
    {
      name: 'visual-desktop',
      testMatch: /visual\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: sessionFile, ...containerBrowser },
    },
    {
      name: 'visual-mobile',
      testMatch: /visual\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Pixel 7'], storageState: sessionFile, ...containerBrowser },
    },
    {
      name: 'no-javascript',
      testMatch: /no-javascript\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: sessionFile, javaScriptEnabled: false },
    },
  ],
  ...(process.env.E2E_WEB_URL === undefined && {
    webServer: [
      {
        command: 'pnpm --filter @mindbridge/api db:migrate && pnpm --filter @mindbridge/api start',
        url: `${apiUrl}/health`,
        reuseExistingServer: !isCI,
        timeout: 60_000,
        env: {
          HOST: '127.0.0.1',
          PORT: port(apiUrl),
          NODE_ENV: 'test',
          LOG_LEVEL: 'warn',
          DATABASE_URL: databaseUrl,
        },
      },
      {
        command: 'pnpm --filter @mindbridge/web start',
        url: `${webUrl}/login`,
        reuseExistingServer: !isCI,
        timeout: 60_000,
        env: {
          WEB_PORT: port(webUrl),
          MINDBRIDGE_API_URL: apiUrl,
          // Overrides a local apps/web/.env.local shortcut: the login flow is what we test.
          MINDBRIDGE_API_KEY: '',
        },
      },
      {
        command: 'node support/https-proxy.ts',
        url: `${httpsWebUrl}/login`,
        ignoreHTTPSErrors: true,
        reuseExistingServer: !isCI,
        timeout: 60_000,
        env: { E2E_HTTPS_UPSTREAM: webUrl, E2E_HTTPS_PORT: port(httpsWebUrl) },
      },
    ],
  }),
});
