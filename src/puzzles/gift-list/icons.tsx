/** Placeholder picture icons (final art: T-059). viewBox 0 0 100 100. */

export function ChildIcon({ child }: { child: number }) {
  return (
    <g>
      <circle cx="50" cy="58" r="26" fill="#f0c2a2" stroke="#1d1d1f" strokeWidth="4" />
      <circle cx="41" cy="58" r="3.5" fill="#1d1d1f" />
      <circle cx="59" cy="58" r="3.5" fill="#1d1d1f" />
      <path
        d="M42 69q8 6 16 0"
        fill="none"
        stroke="#1d1d1f"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {child === 0 && (
        <g stroke="#1d1d1f" strokeWidth="4">
          <path d="M24 50a26 26 0 0 1 52 0z" fill="#c8322b" />
          <circle cx="50" cy="20" r="8" fill="#fffaf0" />
          <rect x="22" y="46" width="56" height="8" rx="4" fill="#fffaf0" />
        </g>
      )}
      {child === 1 && (
        <g fill="none" stroke="#1d1d1f" strokeWidth="4">
          <path d="M26 46q24-22 48 0" fill="#7a4b2a" />
          <circle cx="41" cy="58" r="8" />
          <circle cx="59" cy="58" r="8" />
          <path d="M49 58h2" />
        </g>
      )}
      {child === 2 && (
        <g stroke="#1d1d1f" strokeWidth="4" fill="#d4a634">
          <path d="M25 52q2-26 25-26t25 26q-10-12-25-12t-25 12z" />
          <path d="M22 52q-10 14-4 28l8-2q-4-12 2-22z" />
          <path d="M78 52q10 14 4 28l-8-2q4-12-2-22z" />
        </g>
      )}
      {child === 3 && (
        <g stroke="#1d1d1f" strokeWidth="4" fill="#3f6fb0">
          <path d="M26 46a24 22 0 0 1 48 0z" />
          <path d="M60 44h28v8H60z" />
        </g>
      )}
      {child === 4 && (
        <g stroke="#1d1d1f" strokeWidth="4">
          <path d="M22 50a28 30 0 0 1 56 0" fill="none" />
          <circle cx="22" cy="56" r="11" fill="#f4a9a0" />
          <circle cx="78" cy="56" r="11" fill="#f4a9a0" />
          <path d="M34 36q16-10 32 0" fill="#7a4b2a" />
        </g>
      )}
      {child === 5 && (
        <g stroke="#1d1d1f" strokeWidth="4">
          <path d="M26 50q2-22 24-22t24 22q-10-10-24-10t-24 10z" fill="#3a2a1d" />
          <path d="M50 26l-20-12v24zM50 26l20-12v24z" fill="#c8322b" strokeLinejoin="round" />
          <circle cx="50" cy="26" r="5" fill="#c8322b" />
        </g>
      )}
    </g>
  );
}

export function GiftIcon({ gift }: { gift: number }) {
  const ink = { stroke: '#1d1d1f', strokeWidth: 4, strokeLinejoin: 'round' as const };
  switch (gift) {
    case 0:
      return (
        <g {...ink}>
          <rect x="22" y="40" width="56" height="20" rx="4" fill="#c8322b" />
          <path d="M14 72h66q10 0 10-10" fill="none" strokeLinecap="round" />
          <path d="M30 60v12M70 60v12" />
        </g>
      );
    case 1:
      return (
        <g {...ink} fill="#9b6a43">
          <circle cx="32" cy="28" r="10" />
          <circle cx="68" cy="28" r="10" />
          <circle cx="50" cy="42" r="20" />
          <ellipse cx="50" cy="72" rx="22" ry="18" />
          <circle cx="44" cy="40" r="2.5" fill="#1d1d1f" />
          <circle cx="56" cy="40" r="2.5" fill="#1d1d1f" />
        </g>
      );
    case 2:
      return (
        <g {...ink}>
          <rect x="22" y="38" width="56" height="36" rx="4" fill="#3f6fb0" />
          <ellipse cx="50" cy="38" rx="28" ry="9" fill="#fffaf0" />
          <path d="M22 50l56 16M78 50L22 66" fill="none" />
          <path d="M36 14l10 22M66 12l-8 24" strokeLinecap="round" />
        </g>
      );
    case 4:
      return (
        <g {...ink}>
          <path d="M14 26q18-8 36 0v54q-18-8-36 0z" fill="#3f6fb0" />
          <path d="M86 26q-18-8-36 0v54q18-8 36 0z" fill="#9fd3f0" />
        </g>
      );
    case 5:
      return (
        <g {...ink}>
          <circle cx="50" cy="52" r="34" fill="#f2c94c" />
          <path d="M16 52h68M50 18q-18 34 0 68M50 18q18 34 0 68" fill="none" />
        </g>
      );
    default:
      return (
        <g {...ink}>
          <path d="M50 12l24 30-24 30-24-30z" fill="#d4a634" />
          <path d="M50 12v60M26 42h48" fill="none" />
          <path d="M50 72q-6 8 0 12t0 12" fill="none" strokeLinecap="round" />
        </g>
      );
  }
}
