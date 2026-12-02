# ADR 0007: One-week minimum age for npm packages

Status: accepted (owner, 2026-11-18).

**Decision:** pnpm installs only package versions published at least 7 days ago. This is set in `pnpm-workspace.yaml` (`minimumReleaseAge: 10080`, in minutes) and applies to every install, including CI.

**Why:** a supply-chain guard. Most malicious releases are found and pulled within days.

**Consequences (2026-11-18):** the lockfile was re-resolved under the rule. Six direct dev dependencies were lowered to their newest allowed versions:

| Package | Before | After |
|---|---|---|
| `@playwright/test` | ^1.65.1 | ^1.65.0 |
| `eslint` | ^10.15.0 | ^10.14.0 |
| `jsdom` | ^31.0.1 | ^31.0.0 |
| `meshy-cli` | ~0.8.6 | ~0.8.5 (the Meshy skill's minimum) |
| `prettier` | ^3.10.1 | ^3.10.0 |
| `typescript-eslint` | ^8.73.0 | ^8.72.2 |

Transitive packages (Babel 7.29.14 and others) resolved to older versions on their own. Playwright 1.65.0 uses browser build 1254, so its browsers need a one-time `pnpm exec playwright install`.

Raising a range later is fine once the newer version is a week old.
