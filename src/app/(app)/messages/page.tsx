
import { Icon } from "@/components/icon";export const metadata = { title: "Messages · Mixstro" };

/** The list itself lives in the layout. This fills the right pane from 768px until a chat is picked. */
export default function Messages() {
  return (
    <main className="hidden md:flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
      <span aria-hidden="true" className="size-14 rounded-full bg-paper/6 border border-paper/10 flex items-center justify-center text-smoke">
        <Icon name="chats-circle" size={24} />
      </span>
      <h2 className="text-title4 font-semibold">Pick a conversation</h2>
      <p className="text-subhead text-smoke max-w-[280px]">Your chats with musicians you&apos;ve connected with show up on the left.</p>
    </main>
  );
}
