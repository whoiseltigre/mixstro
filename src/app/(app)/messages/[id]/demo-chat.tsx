import { ChatHeader } from "./chat-header";
import type { Musician } from "@/lib/mock";
import { PlayButton } from "@/components/ui";

import { Icon } from "@/components/icon";
const BARS = [6, 12, 18, 10, 20, 16, 8, 14, 20, 12, 8, 17, 19, 11, 7, 15, 18, 10, 13, 20, 11, 16, 9, 14];

/** The example conversation: clearly labeled, and you can't write in it, so it never passes for a real chat. */
export function DemoChat({ person: m }: { person: Musician }) {
  const first = m.name.split(" ")[0];

  return (
    <main className="relative h-dvh md:h-full flex flex-col">
      <ChatHeader person={m} action={false} />

      <div className="flex-1 overflow-y-auto px-3.5 pt-4 pb-[90px] flex flex-col justify-end gap-2">
        <div className="self-center mb-2 max-w-[300px] rounded-card bg-paper/8 px-4 py-3 text-center text-footnote text-smoke text-pretty">
          <span className="block text-subhead font-semibold text-paper">Example chat</span>
          This shows how a chat on Mixstro looks. {first} is an example, not a real person.
        </div>
        <div className="self-end w-[236px] flex items-center gap-2.5 px-3 py-2.5 rounded-[20px_20px_6px_20px] bubble-own">
          <PlayButton size={34} label="Play your voice note" />
          <div aria-hidden="true" className="flex-1 flex items-center gap-0.5 h-[22px]">
            {BARS.map((h, i) => <span key={i} className="w-[3px] rounded-sm bg-current" style={{ height: h }} />)}
          </div>
          <span className="text-caption font-medium">0:31</span>
        </div>
        <div className="self-start max-w-[78%] px-3.5 py-2.5 rounded-[20px_20px_20px_6px] bg-stage text-callout leading-[1.4] text-pretty">Ha, that riff is very Big Thief. I love it.</div>
        <div className="self-start max-w-[78%] px-3.5 py-2.5 rounded-[20px_20px_20px_6px] bg-stage text-callout leading-[1.4] text-pretty">We have a rehearsal space in Silver Lake. Want to come play Thursday?</div>
        <div className="self-start w-[260px] rounded-card bg-stage p-3 flex flex-col gap-2.5 border border-paper/10">
          <div className="flex items-center gap-2">
            <Icon name="calendar-blank" size={18} />
            <span className="text-subhead font-semibold">Jam session</span>
          </div>
          <span className="text-subhead text-smoke">Thu · 7:00 PM · Silver Lake</span>
          <div className="flex gap-2">
            <button className="flex-1 h-11 rounded-full bg-paper text-ink text-subhead font-semibold">I&apos;m in</button>
            <button className="flex-1 h-11 rounded-full border border-paper/20 text-subhead">Suggest time</button>
          </div>
        </div>
      </div>

      <div className="glass fixed md:absolute z-20 left-1/2 -translate-x-1/2 md:translate-x-0 md:left-4 md:right-4 w-[calc(min(100%,440px)-24px)] md:w-auto bottom-[max(env(safe-area-inset-bottom),16px)] md:bottom-4 min-h-[54px] rounded-sheet flex items-center justify-center px-4 text-subhead text-smoke">
        You can&apos;t message an example.
      </div>
    </main>
  );
}
