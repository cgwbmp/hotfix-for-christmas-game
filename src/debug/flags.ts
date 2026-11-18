/** Dev-tool switches. Every caller also checks `import.meta.env.DEV` so production drops the code. */
export function hasQueryFlag(name: string): boolean {
  if (typeof location === 'undefined') return false;
  return new URLSearchParams(location.search).has(name);
}
