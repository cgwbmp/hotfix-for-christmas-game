import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const SUBPATH_PORT = 4174;
const SUBPATH = '/hotfix/';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Headless WebGL is software-rendered (5–15 fps), and walking takes real time.
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: ['**/subpath.spec.ts', '**/mobile/**'],
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: ['**/subpath.spec.ts', '**/mobile/**'],
    },
    {
      // Firefox: load, language and share behaviour (T-031); full device QA is T-083.
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: ['**/smoke.spec.ts', '**/i18n.spec.ts', '**/share.spec.ts'],
    },
    {
      name: 'mobile-landscape',
      // 1× pixel density: same CSS layout and touch, but headless software GL stays
      // fast enough for functional runs. Real-density performance is T-061 / T-083.
      use: { ...devices['Pixel 7 landscape'], deviceScaleFactor: 1 },
      // The keyboard-only full run is for desktops: a phone has no keyboard.
      testIgnore: ['**/subpath.spec.ts', '**/full-run-keyboard.spec.ts'],
    },
    {
      name: 'mobile-landscape-ios',
      use: { ...devices['iPhone 13 landscape'], deviceScaleFactor: 1 },
      testMatch: ['**/mobile/**', '**/smoke.spec.ts', '**/full-run.spec.ts'],
    },
    {
      // The site must work when GitHub Pages serves it from a repository sub-path (T-002).
      name: 'subpath',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${SUBPATH_PORT}${SUBPATH}` },
      testMatch: '**/subpath.spec.ts',
    },
  ],
  webServer: [
    {
      command: `pnpm build:e2e && pnpm preview --outDir dist-e2e --port ${PORT} --strictPort`,
      port: PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `BASE_PATH=${SUBPATH} pnpm exec vite build --outDir dist-subpath && pnpm preview --outDir dist-subpath --base ${SUBPATH} --port ${SUBPATH_PORT} --strictPort`,
      port: SUBPATH_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
