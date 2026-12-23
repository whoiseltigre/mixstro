/**
 * Solid instrument icons, one per family, on a 64px grid with the optical padding built in.
 * Drawn in currentColor so the parent sets the color (Sundy's set, 2026-12-23).
 */
const ART: Record<string, React.ReactNode> = {
  Guitar: (
    <g transform="translate(2 2) scale(.9375) rotate(-34 32 32)">
      <path d="M-2 32C-2 23 5 18 13 20C19 22 21 17 27 20Q32 22 32 29.5H54L56 27.5H65V36.5H56L54 34.5H30Q26 40 34 39Q31 46 23 44C17 42 16 45 10 45C3 45 -2 40 -2 32Z M12 26H16V37H12Z M21 26H25V37H21Z M6 36a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0 M10 40a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0" fillRule="evenodd" />
      <rect x={54.75} y={25} width={2.5} height={4} rx={1} />
      <rect x={54.75} y={35} width={2.5} height={4} rx={1} />
      <rect x={58.75} y={25} width={2.5} height={4} rx={1} />
      <rect x={58.75} y={35} width={2.5} height={4} rx={1} />
      <rect x={62.75} y={25} width={2.5} height={4} rx={1} />
      <rect x={62.75} y={35} width={2.5} height={4} rx={1} />
    </g>
  ),
  Bass: (
    <g transform="translate(2 2) scale(.9375) rotate(-34 32 32)">
      <path d="M-2 33Q-2 20 11 22C21 24 24 15 36 20C36 23 27 21 27 29.7H51L55 26H65Q69 26 67 31L62 34.3H27C25 39 30 39 32 39C31 45 20 40 15 42Q-2 48 -2 33Z M7 27H10V37H7Z M15 26H18V34H15Z M20 31H23V38H20Z M9 40a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0" fillRule="evenodd" />
      <rect x={51} y={26} width={1.8} height={5} rx={0.5} />
      <circle cx={51.9} cy={25.5} r={1.7} />
      <rect x={55.5} y={25.3} width={1.8} height={5} rx={0.5} />
      <circle cx={56.4} cy={24.8} r={1.7} />
      <rect x={60} y={24.6} width={1.8} height={5} rx={0.5} />
      <circle cx={60.9} cy={24.1} r={1.7} />
      <rect x={64.5} y={23.9} width={1.8} height={5} rx={0.5} />
      <circle cx={65.4} cy={23.4} r={1.7} />
    </g>
  ),
  Drums: (
    <>
      <circle cx={31} cy={39} r={14} />
      <path d="M7 20Q16 17 25 20V24Q18 27 15 33H7Z M40 16Q45 14 49 14V11H52V14Q56 14 61 16V18Q50 21 40 18Z" fillRule="evenodd" />
      <path d="M50.5 18V51M45 50L50.5 41 57 51M17 43L12 51" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  Keys: (
    <>
      <path d="M7 20H57Q60 20 60 23V41Q60 44 57 44H7Q4 44 4 41V23Q4 20 7 20Z M10 20V35H11V44H13V35H14V20Z M18 20V35H19V44H21V35H22V20Z M27 20V44H29V20Z M34 20V35H35V44H37V35H38V20Z M42 20V35H43V44H45V35H46V20Z M50 20V35H51V44H53V35H54V20Z" fillRule="evenodd" />
    </>
  ),
  Vocals: (
    <>
      <rect x={24} y={12} width={16} height={28} rx={8} />
      <path d="M20 30V32A12 12 0 0 0 44 32V30M32 44V51M28 51H36" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  Strings: (
    <g transform="translate(2 2) scale(.9375) rotate(32 32 32)">
      <path d="M23 9H29V14H28V24C34 22 39 27 35 32Q29 36 36 39C45 48 35 56 26 56C17 56 7 48 16 39Q23 36 17 32C13 27 18 22 24 24V14H23Z M24.5 27V38H27.5V27Z M22.5 44L26 52 29.5 44Z" fillRule="evenodd" />
      <rect x={20} y={13} width={12} height={2.5} rx={1} />
      <rect x={20} y={18} width={12} height={2.5} rx={1} />
      <rect x={43} y={11} width={3.5} height={42} rx={1.5} />
    </g>
  ),
  Horns: (
    <>
      <path d="M4 28H38Q51 28 58 20H60V43H58Q51 34 38 34H4Z" fillRule="evenodd" />
      <rect x={3} y={26} width={3} height={10} rx={1} />
      <path d="M18 32A6 6 0 0 0 18 44H35A6 6 0 0 0 35 32M20 23V44M27 23V44M34 23V44" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={17.5} y={21} width={5} height={3} rx={0.5} />
      <rect x={24.5} y={21} width={5} height={3} rx={0.5} />
      <rect x={31.5} y={21} width={5} height={3} rx={0.5} />
    </>
  ),
  Producer: (
    <>
      <rect x={14} y={14} width={3} height={36} rx={1} />
      <rect x={9} y={22} width={13} height={9} rx={1} />
      <rect x={31} y={14} width={3} height={36} rx={1} />
      <rect x={26} y={33} width={13} height={9} rx={1} />
      <rect x={48} y={14} width={3} height={36} rx={1} />
      <rect x={43} y={17} width={13} height={9} rx={1} />
    </>
  ),
  Songwriter: (
    <>
      <rect x={5} y={23} width={29} height={3.6} rx={1} />
      <rect x={5} y={34} width={21} height={3.6} rx={1} />
      <path d="M29 43L48 19 56 25 37 49 27 52Z M51 16L53 13Q54 12 56 13L61 17Q62 18 61 20L59 22Z" fillRule="evenodd" />
    </>
  ),
  DJ: (
    <>
      <path d="M12 14H52Q57 14 57 19V45Q57 50 52 50H12Q7 50 7 45V19Q7 14 12 14Z M10 32A13 13 0 1 0 36 32A13 13 0 1 0 10 32Z M21 32A2 2 0 1 0 25 32A2 2 0 1 0 21 32Z M46 25A4 4 0 1 1 49 26L42 39 39 41 37.5 38Z M46 43a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" fillRule="evenodd" />
    </>
  ),
};

export function InstrumentIcon({ family, size = 26 }: { family: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" focusable="false">
      {ART[family] ?? <circle cx="32" cy="32" r="14" />}
    </svg>
  );
}
