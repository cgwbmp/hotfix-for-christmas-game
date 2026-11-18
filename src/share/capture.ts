/**
 * Off-screen render of the forest for the share picture (T-031). The Canvas
 * child registers `render`; the share flow calls it on demand. The main canvas
 * never needs `preserveDrawingBuffer`.
 */
export const SHARE_W = 1200;
export const SHARE_H = 630;

type Render = () => ImageData | null;
let render: Render | null = null;

export function registerShareRenderer(fn: Render | null): void {
  render = fn;
}

export function renderForest(): ImageData | null {
  return render?.() ?? null;
}
