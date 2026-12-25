/**
 * Solid instrument icons, one per family, on a 64px grid with the optical padding built in.
 * Drawn in currentColor so the parent sets the color (Sundy's set, 2026-12-23).
 * Guitar (acoustic) and Bass (long-neck electric) are free MIT icons so the two never look alike;
 * Keys shows four big keys and Strings drops the bow, so each reads at 24px.
 */
const ART: Record<string, React.ReactNode> = {
  Guitar: (
    // Phosphor "guitar" fill (MIT, phosphoricons.com), on its own 256 grid.
    <svg x={4} y={4} width={56} height={56} viewBox="0 0 256 256">
      <path d="m249.66 46.34l-40-40a8 8 0 0 0-11.32 11.32l2.35 2.34l-60.17 60.16c-22.79-11.86-48.31-10.87-63.77 4.58a42.3 42.3 0 0 0-9.39 14.37a8.24 8.24 0 0 1-7.55 4.89c-14.59.49-27.26 5.72-36.65 15.11C11.08 131.22 6 148.6 8.74 168.07C11.4 186.7 21.07 205.15 36 220s33.34 24.56 52 27.22a71 71 0 0 0 10.1.78c15.32 0 28.83-5.23 38.76-15.16c9.39-9.39 14.62-22.06 15.11-36.65a8.24 8.24 0 0 1 4.92-7.55a42.2 42.2 0 0 0 14.37-9.39c15.45-15.46 16.44-41 4.58-63.77L236 55.31l2.34 2.35a8 8 0 0 0 11.32-11.32m-156 159.31a8 8 0 0 1-11.31 0l-32-32a8 8 0 0 1 11.32-11.31l32 32a8 8 0 0 1-.01 11.31m42.14-45.86a28 28 0 1 1 0-39.59a28 28 0 0 1 0 39.59m31.06-58a87 87 0 0 0-6-6.68a85 85 0 0 0-6.69-6L176 67.31L188.69 80ZM200 68.68L187.32 56L212 31.31L224.69 44Z" />
    </svg>
  ),
  Bass: (
    // Pullo "guitar-electric" fill (MIT, github.com/pullo-si/pullo-icons): long neck reads as a bass.
    <svg x={4} y={4} width={56} height={56} viewBox="0 0 256 256">
      <path d="m216.08 54.3l-85.32 85.31q1.6-.02 2.75-.06q1.09-.03 2.79-.33q1.2-.22 3.79-.79q2.42-.55 3.63-.77q2.29-.43 4.03-.54q2.76-.16 4.98.44q3.75 1.01 5.96 3.97q3.92 5.22 2 15.46q-.68 3.66-1.99 7.35q-1.38 3.86-3.18 6.98q-1.84 3.2-5.2 6.35q-1.75 1.65-5.52 4.64q-3.71 2.94-5.36 4.51q-2.46 2.33-3.86 4.55q-1.07 1.7-2.11 4.81q-.73 2.17-2.05 7.17q-.98 3.7-1.54 5.58q-.97 3.29-1.96 5.83q-2.8 7.12-7.06 11.38q-3.58 3.58-8.26 6.77q-4.73 3.22-9.91 5.59q-5.56 2.53-10.99 3.77q-6.15 1.4-11.65 1.02q-5.41-.37-11.59-2.53q-5.47-1.91-11.21-5.09q-5.37-2.98-10.41-6.75q-4.98-3.73-8.97-7.72q-4-4-7.73-8.98q-3.77-5.04-6.75-10.41q-3.18-5.74-5.09-11.21q-2.16-6.18-2.53-11.59q-.38-5.49.98-11.63q1.21-5.49 3.71-11.05q2.38-5.27 5.61-9.98q3.29-4.78 7-8.3q4.27-4.05 11.4-6.41q2.51-.83 5.77-1.58q1.85-.43 5.51-1.17q5.62-1.14 8-1.84q3.23-.96 4.79-2.07q2.1-1.5 4.05-4.38q.9-1.32 1.93-3.17q.66-1.18 1.96-3.68q2.17-4.19 3.44-6.25q2.34-3.82 4.91-6.38q2.73-2.74 6.12-5.49q3.27-2.65 6.67-4.93q7.92-5.32 13.31-6.55q3.43-.8 6.65-.38q3.7.49 6.63 2.49q3.19 2.19 4.87 5.75q1.55 3.3 1.55 7.35q0 2.2-.67 5.03q-.49 2.08-1.41 4.77q-1.05 3.11-3.75 9.84q-1.75 4.36-2.55 6.49l80.61-80.6l1.81-16.3a8 8 0 0 1 3.66-5.87l15.56-9.9a8 8 0 0 1 2.49-1.05l9.19-2.12a8 8 0 0 1 9.65 9.36l-1.41 7.07a8 8 0 0 1-2.36 4.26ZM82.17 149.69a8 8 0 0 0-11.32 0a8 8 0 0 0 0 11.32l27.2 27.2a8 8 0 0 0 11.32 0a8 8 0 0 0 0-11.32Zm5.71 48.69l-27.2-27.19a8 8 0 0 0-11.32 0a8 8 0 0 0 0 11.32l27.2 27.19a8 8 0 0 0 13.66-5.66a8 8 0 0 0-2.34-5.66" />
    </svg>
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
      <path d="M8 12H56Q60 12 60 16V48Q60 52 56 52H8Q4 52 4 48V16Q4 12 8 12Z M4 18.5H60V20.5H4Z M13.5 20.5V38H16.9V52H19.1V38H22.5V20.5Z M27.5 20.5V38H30.9V52H33.1V38H36.5V20.5Z M44.9 20.5V52H47.1V20.5Z" fillRule="evenodd" />
    </>
  ),
  Vocals: (
    <>
      <rect x={24} y={12} width={16} height={28} rx={8} />
      <path d="M20 30V32A12 12 0 0 0 44 32V30M32 44V51M28 51H36" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  Strings: (
    <g transform="translate(32 32) scale(1.12) translate(-26 -32.5)">
      <path d="M23 9H29V14H28V24C34 22 39 27 35 32Q29 36 36 39C45 48 35 56 26 56C17 56 7 48 16 39Q23 36 17 32C13 27 18 22 24 24V14H23Z M24.5 27V38H27.5V27Z M22.5 44L26 52 29.5 44Z" fillRule="evenodd" />
      <rect x={20} y={13} width={12} height={2.5} rx={1} />
      <rect x={20} y={18} width={12} height={2.5} rx={1} />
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
