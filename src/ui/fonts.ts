/** The UI typeface (T-059, src/app/fonts.css), for text drawn on a canvas. */
export const FONT_STACK = "Nunito, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/**
 * Resolves once Nunito at `weight` is loaded for `text` (or could not be): a canvas does not
 * trigger a font load by itself, so it would draw in the fallback. Never rejects.
 */
export function loadFont(weight: number, text: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts.load(`${weight} 16px Nunito`, text).then(
    () => undefined,
    () => undefined,
  );
}
