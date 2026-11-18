/** Preview bubble time: ~250 ms per word, at least 3 s (T-015). */
export function previewDurationMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3000, words * 250);
}
