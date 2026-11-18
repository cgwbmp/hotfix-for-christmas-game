/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' keeps the `window.__game` test hook in a production bundle built for e2e (T-007). */
  readonly VITE_E2E?: string;
  /** '1' builds the `?playtest` stats mode (T-034). Never set for a release. */
  readonly VITE_PLAYTEST?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
