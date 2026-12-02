import type { Sender } from '../game/script';
import type { SpriteId } from '../game/sprites.manifest';

/**
 * Chat avatars (T-059): clay portraits rendered by `pnpm sprites` from the character models, and
 * Snowall's face on its screen. The system has a plain icon instead (Phone.tsx). Generic, not any
 * real app's look.
 */
export const AVATAR: Record<Exclude<Sender, 'system'>, SpriteId> = {
  santa: 'phone/santa',
  pip: 'phone/pip',
  snowall: 'phone/snowall',
  mary: 'phone/mary',
};

export const SENDER_COLOR: Record<Sender, string> = {
  santa: '#c8322b',
  pip: '#2f6b3a',
  snowall: '#2b3a4a',
  mary: '#9e2420',
  system: '#6b6b6b',
};

/** Avatar backgrounds: light tints, so the clay portraits read on them. */
export const AVATAR_BACKGROUND: Record<Sender, string> = {
  santa: '#f6d9cf',
  pip: '#d6ead2',
  snowall: '#d5dee8',
  mary: '#f3dcd6',
  system: '#e6e1d6',
};
