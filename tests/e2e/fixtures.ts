import { test as base, expect } from '@playwright/test';

/** Exact messages allowed by docs/decisions/0003-console-allowlist.md. */
const ALLOWED: RegExp[] = [
  /^\[JavaScript Warning: "WebGL warning: drawArraysInstanced: Depth texture comparison requests \(e\.g\. `LINEAR`\) Filtering, but behavior is implementation-defined, and so on some systems will sometimes behave as `NEAREST`\. \(warns once\)"\]$/,
  /^THREE\.Clock: This module has been deprecated\. Please use THREE\.Timer instead\.$/,
  /^\[\.WebGL-0x[0-9a-f]+\]GL Driver Message \(OpenGL, Performance, [A-Z_]+, High\): GPU stall due to ReadPixels( \(this message will no longer repeat\))?$/,
];

/**
 * Every e2e test fails on console errors/warnings, page errors and requests to
 * other origins (spec: no tracking, no live AI, no CDNs).
 */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      const origin = new URL(baseURL ?? 'http://localhost').origin;
      page.on('console', (msg) => {
        if (msg.type() !== 'error' && msg.type() !== 'warning') return;
        const text = msg.text();
        if (!ALLOWED.some((re) => re.test(text))) problems.push(`console.${msg.type()}: ${text}`);
      });
      page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('data:') || url.startsWith('blob:')) return;
        if (new URL(url).origin !== origin) problems.push(`off-origin request: ${url}`);
      });
      await use();
      expect(problems, 'console / network guard').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
