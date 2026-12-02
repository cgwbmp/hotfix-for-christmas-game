import type { Language } from '../i18n/languages';
import { translate } from '../i18n/translate';
import { FONT_STACK, loadFont } from '../ui/fonts';
import { isTouchDevice } from '../ui/useIsTouch';
import { renderForest, SHARE_H, SHARE_W } from './capture';

export type ShareOutcome =
  /** Web Share sheet with the picture and the link (mobile). */
  | { kind: 'shared' }
  /** Clipboard has both the link and the picture. */
  | { kind: 'copied-both' }
  /** Clipboard has the link; the picture is offered as a download. */
  | { kind: 'copied-link'; downloadUrl: string | null }
  | { kind: 'cancelled' }
  | { kind: 'failed'; downloadUrl: string | null };

/** The canonical game URL: no query, no hash, no tracking parameters. */
export function canonicalUrl(): string {
  return new URL(import.meta.env.BASE_URL, location.origin).toString();
}

export async function sharePicture(language: Language): Promise<Blob | null> {
  // Title banner in the current language, in the UI font (T-059).
  const title = translate(language, 'app.title');
  const line = translate(language, 'ending.title');
  await Promise.all([loadFont(800, title), loadFont(700, line)]);
  const forest = renderForest();
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const g = canvas.getContext('2d');
  if (!g) return null;
  if (forest) g.putImageData(forest, 0, 0);
  else {
    g.fillStyle = '#f7f4ee';
    g.fillRect(0, 0, SHARE_W, SHARE_H);
  }
  g.fillStyle = 'rgba(255, 250, 240, 0.92)';
  g.beginPath();
  g.roundRect(SHARE_W / 2 - 360, 24, 720, 118, 24);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#1d1d1f';
  g.stroke();
  g.fillStyle = '#c8322b';
  g.textAlign = 'center';
  g.font = `800 52px ${FONT_STACK}`;
  g.fillText(title, SHARE_W / 2, 84);
  g.fillStyle = '#1d1d1f';
  g.font = `600 30px ${FONT_STACK}`;
  g.fillText(line, SHARE_W / 2, 124);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** Share or copy the link and the forest picture (T-031), degrading by browser support. */
export async function shareGame(language: Language): Promise<ShareOutcome> {
  const url = canonicalUrl();
  const title = translate(language, 'app.title');
  const blob = await sharePicture(language);
  const file = blob ? new File([blob], 'hotfix-for-christmas.png', { type: 'image/png' }) : null;

  // Phones get the share sheet; desktops copy (T-031), even where a share sheet exists.
  if (
    file &&
    isTouchDevice() &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], url, title, text: title });
      return { kind: 'shared' };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return { kind: 'cancelled' };
    }
  }

  const downloadUrl = blob ? URL.createObjectURL(blob) : null;
  if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([url], { type: 'text/plain' }),
          'image/png': blob,
        }),
      ]);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      return { kind: 'copied-both' };
    } catch {
      // Multi-type clipboard writes are not supported everywhere: fall back to the link.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return { kind: 'copied-link', downloadUrl };
  } catch {
    return { kind: 'failed', downloadUrl };
  }
}
