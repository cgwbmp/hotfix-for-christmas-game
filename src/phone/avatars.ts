import type { Sender } from '../game/script';

/** Avatar glyphs: generic, not any real app's look. */
export const AVATAR: Record<Sender, string> = {
  santa: '🎅',
  pip: '🧝',
  snowall: '📹',
  mary: '🔧',
  system: '⚙️',
};

export const SENDER_COLOR: Record<Sender, string> = {
  santa: '#c8322b',
  pip: '#2f6b3a',
  snowall: '#2b3a4a',
  mary: '#9e2420',
  system: '#6b6b6b',
};
