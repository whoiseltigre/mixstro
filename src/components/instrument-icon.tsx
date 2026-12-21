import { Icon, type IconName } from "@/components/icon";

/** One icon per instrument family, from the same set and line weight as the rest of the app (components/icon.tsx). */
const NAMES: Record<string, IconName> = {
  Guitar: "guitar",
  // A bass clef: the one symbol every bassist reads.
  Bass: "bass-clef",
  Drums: "drum",
  Keys: "piano-keys",
  Vocals: "microphone-stage",
  Strings: "violin",
  Horns: "horn",
  Producer: "faders",
  Songwriter: "pen-nib",
  DJ: "vinyl-record",
};

export function InstrumentIcon({ family, size = 26 }: { family: string; size?: number }) {
  return <Icon name={NAMES[family] ?? "music-notes"} size={size} />;
}
