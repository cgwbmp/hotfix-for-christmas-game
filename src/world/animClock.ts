/**
 * Stop-motion clock (SPEC "Animation style"): character and prop poses read a
 * stepped time, so they snap between held poses at 8–12 FPS. Mary's ground
 * position, her facing turn, the camera and the UI use smooth real time.
 */
export const ANIM_FPS = 12;

export function stepped(t: number, fps: number = ANIM_FPS): number {
  return Math.floor(t * fps) / fps;
}

/** True when the user asked for less motion; poses then hold still. */
export function prefersReducedMotion(): boolean {
  return (
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
