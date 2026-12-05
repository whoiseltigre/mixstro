import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { HeaderButton, PlusIcon, TabHeader } from "@/components/tab-header";
import { getBoard, type BoardPost } from "@/lib/board";
import { COLOR, GEL } from "@/lib/tokens";

export const metadata = { title: "The Board · Mixstro" };
export const dynamic = "force-dynamic";

// Shelves, like Apple Music's Browse: one row per kind of post, each with its own gel color.
// Each post sits on exactly one shelf (the first that fits), so the same card never repeats.
// Newness is shown by the "New" tag on the card, not by a shelf of its own.
const SHELVES: { title: string; sub: string; color: string; match: (p: BoardPost) => boolean }[] = [
  { title: "Your posts", sub: "See who answered", color: "#F5F1EC", match: (p) => p.mine },
  { title: "Bands looking for members", sub: "Open spots in bands and projects", color: GEL.blue, match: (p) => p.kind === "Band seeking" && !p.paid },
  { title: "Sessions and paid work", sub: "Studio days, subs and shows", color: GEL.teal, match: (p) => p.kind === "Session" || p.paid },
  { title: "Collabs and co-writes", sub: "Writing, remote projects, just for fun", color: GEL.pink, match: (p) => p.kind === "Collab" },
  { title: "More near you", sub: "Everything else posted nearby", color: COLOR.tungsten, match: () => true },
];

export default async function Board() {
  const { posts, area } = await getBoard();
  const shelfOf = (p: BoardPost) => SHELVES.findIndex((s) => s.match(p));
  // Newest first inside each shelf.
  const sorted = [...posts].sort((a, b) => Number(b.isNew) - Number(a.isNew));
  const shelves = SHELVES.map((s, i) => ({ ...s, posts: sorted.filter((p) => shelfOf(p) === i) })).filter((s) => s.posts.length);

  return (
    <main className="md:pt-6 pb-tabbar md:pb-16 flex flex-col gap-7 md:gap-9">
      <TabHeader
        title="Board"
        actions={
          <HeaderButton label="Post on the Board" href="/board/new">
            <PlusIcon />
          </HeaderButton>
        }
        desktop={
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-callout font-medium text-smoke">{area}</span>
              <h1 className="headline text-display-lg">The Board</h1>
            </div>
            <Link href="/board/new" className="h-11 px-5 rounded-full bg-paper text-ink text-callout font-semibold flex items-center gap-1.5 hover:bg-paper/90 transition">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              Post
            </Link>
          </div>
        }
      />

      {shelves.length === 0 && (
        <section className="mx-5 md:mx-0 rounded-panel bg-stage p-6 md:p-8 flex flex-col gap-3 items-start" style={{ background: "radial-gradient(120% 140% at 0% 0%, rgb(255 178 69 / 0.18), transparent 60%), var(--color-stage)" }}>
          <h2 className="text-title2 font-semibold tracking-[-0.01em]">Nothing posted near you yet</h2>
          <p className="text-callout text-smoke max-w-[460px]">
            Need a drummer, a sub for Saturday, or someone to write with? Post it and musicians nearby answer with their profile.
          </p>
          <Link href="/board/new" className="mt-1 h-11 px-5 rounded-full bg-paper text-ink text-callout font-semibold flex items-center">
            Post the first one
          </Link>
        </section>
      )}

      {shelves.map((s) => (
        <section key={s.title} aria-labelledby={`shelf-${s.color}`} className="flex flex-col gap-3">
          <div className="px-5 md:px-0 flex items-center gap-2.5">
            <span className="size-2.5 rounded-full shrink-0" style={{ background: s.color }} aria-hidden="true" />
            <h2 id={`shelf-${s.color}`} className="text-title4 md:text-title3 font-semibold tracking-[-0.01em]">{s.title}</h2>
            <span className="hidden md:inline text-subhead text-smoke">{s.sub}</span>
          </div>
          <ul className="stagger hscroll flex gap-3 px-5 snap-x snap-mandatory scroll-px-5 md:grid md:grid-cols-3 xl:grid-cols-4 md:gap-5 md:px-0 md:overflow-visible">
            {s.posts.map((p) => (
              <li key={p.id} className="snap-start shrink-0 w-[250px] md:w-auto min-w-0">
                <PostCard post={p} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
