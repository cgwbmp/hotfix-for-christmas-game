/**
 * HUD icons (T-059): inline SVG in the clay palette (src/world/palette.ts), all decorative; the
 * buttons around them carry the labels. Each shape has an ink outline and a soft highlight at its
 * upper left, the way the clay pieces catch the light.
 */

const INK = '#1d1d1f';
const RED = '#c8322b';
const CREAM = '#fffaf0';
const GOLD = '#d4a634';
const EVERGREEN = '#2f6b3a';
const SHINE = 'rgba(255, 255, 255, 0.45)';

/** A speaker: with sound waves, or crossed out when muted. */
export function SpeakerIcon({ muted = false, size = 22 }: { muted?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M3.5 9h4l5.5-4.5v15L7.5 15h-4z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5 10.4h2.6" stroke={SHINE} strokeWidth="1.4" strokeLinecap="round" />
      {muted ? (
        <path d="M16 9l5 6M21 9l-5 6" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <g fill="none" strokeLinecap="round">
          <path d="M16 8.5c1.8 2 1.8 5 0 7" stroke={INK} strokeWidth="2.4" />
          <path d="M18.6 5.8c3.3 3.5 3.3 8.9 0 12.4" stroke={INK} strokeWidth="2.4" />
          <path d="M16 8.5c1.8 2 1.8 5 0 7" stroke={GOLD} strokeWidth="1" />
          <path d="M18.6 5.8c3.3 3.5 3.3 8.9 0 12.4" stroke={GOLD} strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}

/** The in-game phone: a red handset with a chat bubble on its cream screen. */
export function PhoneIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect
        x="7.5"
        y="2.5"
        width="17"
        height="27"
        rx="4"
        fill={RED}
        stroke={INK}
        strokeWidth="1.6"
      />
      <rect
        x="10"
        y="6"
        width="12"
        height="17.5"
        rx="1.5"
        fill={CREAM}
        stroke={INK}
        strokeWidth="1.2"
      />
      <path
        d="M12 9.5h8a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4.5l-2.5 2v-2H12a1.5 1.5 0 0 1-1.5-1.5v-4A1.5 1.5 0 0 1 12 9.5z"
        fill={EVERGREEN}
        transform="translate(-0.5 0) scale(0.95)"
      />
      <path d="M13 12.2h5.5M13 14.4h3.5" stroke={CREAM} strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="16" cy="26.4" r="1.4" fill={GOLD} stroke={INK} strokeWidth="0.8" />
      <path d="M9.6 5.2v4" stroke={SHINE} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** "Enter": an open hangar door with an arrow going in. */
export function EnterIcon({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M4 21V11a8 8 0 0 1 16 0v10z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 21v-7a3.5 3.5 0 0 1 7 0v7z"
        fill={CREAM}
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12 11.5v6M9.6 15.2l2.4 2.4 2.4-2.4"
        fill="none"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.4 9.5a6 6 0 0 1 3-3.6"
        fill="none"
        stroke={SHINE}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The edge marker pointing at an unsolved hangar off screen (EdgeArrows rotates it): a cream
 * token with a red arrowhead carrying the unsolved plaque's "!".
 */
export function EdgeMarker() {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill={CREAM} stroke={INK} strokeWidth="2.2" />
      <path
        d="M10.5 13a11 11 0 0 1 6-5"
        fill="none"
        stroke={SHINE}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M12.5 11.5L30 20 12.5 28.5z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="17.4" y="15.6" width="3.4" height="5.4" rx="1" fill={CREAM} />
      <rect x="17.4" y="22.4" width="3.4" height="2.8" rx="1" fill={CREAM} />
    </svg>
  );
}
