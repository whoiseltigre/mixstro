import { Suspense } from "react";
import Link from "next/link";
import { PersonPhoto } from "@/components/person-photo";
import { HeroLink } from "@/components/hero";
import { artistTint } from "@/lib/artists";
import { PostCard } from "@/components/post-card";
import { SectionTitle, buttonClass } from "@/components/ui";
import { Bone } from "@/components/skeletons";
import { EarlyArea } from "@/components/early-area";
import { WelcomeBack } from "@/components/welcome-back";
import { RoleAlertCard } from "@/components/role-alert";
import { RemoteLane } from "@/components/remote-lane";
import { getBoardPreview } from "@/lib/board";
import { EARLY_AREA, getRemoteLane, getRoleAlert, getStage, getTodayDeck } from "@/lib/people";
import { HomeHeader, YourStage } from "./your-stage";

export const metadata = { title: "Home · Mixstro" };
export const dynamic = "force-dynamic";

/** How long the musicians wait for the "a drummer just joined" card before showing without it. */
const ALERT_GRACE_MS = 300;

/**
 * Home leads with people: who's waiting on you, the musicians near you, then one slim row for
 * your own page and what's on the Board. Never a dead end: every section has somewhere to go.
 *
 * Each section loads on its own (Suspense), so the musicians near you show up as soon as they're
 * ready, even while the remote row or the Board are still on their way. Every read starts at
 * once; the shared ones (who you are, your Connects, the deck) are read once per request.
 */
export default function Home() {
  return (
    <main className="relative overflow-x-clip md:pt-6 pb-tabbar md:pb-16 flex flex-col gap-7 md:gap-9">
      <div
        aria-hidden="true"
        className="md:hidden absolute right-[-140px] top-[-160px] w-[480px] h-[360px] rounded-full opacity-30 blur-[80px] pointer-events-none"
        style={{ background: "radial-gradient(#B5C5FF, transparent 70%)" }}
      />
      <HomeHeader />
      <WelcomeBack />

      {/* A new city leads with the honest "you're early" card and the nearest real musicians. */}
      <Suspense fallback={null}>
        <Early />
      </Suspense>

      <Suspense fallback={<DeckSkeleton />}>
        <NearYou />
      </Suspense>

      <Suspense fallback={<Bone className="mx-5 md:mx-0 md:max-w-[560px] h-[76px] rounded-card-lg" />}>
        <StageRow />
      </Suspense>

      <Suspense fallback={null}>
        <Remote />
      </Suspense>

      <Suspense fallback={<BoardRowSkeleton />}>
        <OnTheBoard />
      </Suspense>

      {/* Examples come last, under their own label, and only while there's no one real to show. */}
      <Suspense fallback={null}>
        <NearYou examples />
      </Suspense>
    </main>
  );
}

/** "Waiting on your reply", the role alert and the musicians near you: the top of Home, drawn together so nothing jumps above the cards once they're tappable. */
async function NearYou({ examples = false }: { examples?: boolean }) {
  const alertP = getRoleAlert().catch(() => null);
  const { people, incoming, yourTurn } = await getTodayDeck();
  // The alert is read alongside the deck and is nearly always ready with it; if it isn't, the musicians don't wait.
  const alert = await Promise.race([alertP, new Promise<null>((r) => setTimeout(() => r(null), ALERT_GRACE_MS))]);
  const asked = people.filter((p) => incoming.includes(p.id));
  const onlySamples = people.length > 0 && people.every((p) => p.sample);
  // The top slot skips an all-example row (it moves to the bottom of Home); the bottom slot shows only that.
  if (examples && !onlySamples) return null;
  const showRow = examples || !onlySamples;

  return (
    <>
      {!examples && alert && <RoleAlertCard alert={alert} />}

      {!examples && yourTurn > 0 && (
        <Link href="/messages" className="relative mx-5 md:mx-0 p-4 rounded-card-lg bg-stage border border-gel-teal/40 flex items-center gap-3 transition hover:border-gel-teal">
          <span className="size-2.5 rounded-full bg-gel-teal shrink-0" aria-hidden="true" />
          <span className="flex-1 text-callout font-semibold">
            {yourTurn === 1 ? "A musician is waiting on your reply" : `${yourTurn} musicians are waiting on your reply`}
          </span>
          <span className="text-subhead font-semibold text-gel-teal">Reply</span>
        </Link>
      )}

      {!examples && asked.length > 0 && (
        <Link href={asked.length === 1 ? `/m/${asked[0].username}` : "/discover/today"} className="relative mx-5 md:mx-0 p-4 rounded-card-lg bg-stage border border-gel-pink/40 flex items-center gap-3 transition hover:border-gel-pink">
          <span className="size-2.5 rounded-full bg-gel-pink shrink-0" aria-hidden="true" />
          <span className="flex-1 text-callout font-semibold">
            {asked.length === 1 ? `${asked[0].name} wants to play with you` : `${asked.length} musicians want to play with you`}
          </span>
          <span className="text-subhead font-semibold text-gel-pink">See</span>
        </Link>
      )}

      {showRow && <section aria-labelledby={examples ? "examples" : "near-you"} className="relative flex flex-col gap-3 min-w-0">
        <SectionTitle id={examples ? "examples" : "near-you"} href="/discover/today">
          {/* People who asked you come first, each with an "Asked you" tag; the row as a whole is still everyone near you. */}
          {onlySamples ? "Examples · how profiles look" : "Musicians near you"}
        </SectionTitle>
        {people.length ? (
          <ul className="stagger hscroll flex gap-2.5 md:gap-3.5 px-5 md:px-0 snap-x snap-mandatory scroll-px-5 md:scroll-px-0">
            {[...asked, ...people.filter((p) => !incoming.includes(p.id))].map((m, i) => (
              <li key={m.id} className="snap-start shrink-0 w-[200px] md:w-[230px]">
                <HeroLink href={`/m/${m.username}`} heroKey={m.username} tint={artistTint(m.id)} className="press-card group relative block h-[272px] md:h-[310px] rounded-card-lg overflow-hidden">
                  <PersonPhoto person={m} priority={i < 2} sizes="230px" initialsSize={48} className="object-[50%_30%] transition duration-500 group-hover:scale-[1.04]" />
                  <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgb(15_13_11/0.95))]" />
                  {(incoming.includes(m.id) || m.sample) && (
                    <span className="absolute left-2.5 top-2.5 glass-thick h-7 px-3 rounded-full text-caption font-semibold flex items-center">
                      {incoming.includes(m.id) ? "Asked you" : "Example"}
                    </span>
                  )}
                  <span className="absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
                    <span className="text-caption font-semibold tracking-[0.1em] uppercase text-gel-peach truncate">
                      {m.instrument} · {m.distanceMi ? `${m.distanceMi.toLocaleString("en-US")} mi` : m.neighborhood}
                    </span>
                    <span className="text-body-lg font-semibold truncate">{m.name}</span>
                    {m.lookingFor && <span className="text-caption text-paper/75 truncate">{m.lookingFor}</span>}
                  </span>
                </HeroLink>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyCard title="You're early here" body="Share your page so the musicians you know join first." />
        )}
      </section>}
    </>
  );
}

async function StageRow() {
  const stage = await getStage().catch(() => null);
  return stage ? (
    <div className="md:max-w-[560px]">
      <YourStage stage={stage} />
    </div>
  ) : null;
}

async function Remote() {
  const lane = await getRemoteLane().catch(() => null);
  if (!lane || lane.youRemote === null) return null;
  return <RemoteLane people={lane.remote} youRemote={lane.youRemote} />;
}

async function OnTheBoard() {
  const posts = await getBoardPreview().catch(() => []);
  // Only sample posts so far: call them what they are, like "Example musicians" above.
  const onlySamples = posts.length > 0 && posts.every((p) => p.sample);
  return (
    <section aria-labelledby="on-board" className="relative flex flex-col gap-3">
      <SectionTitle id="on-board" href="/board">
        {onlySamples ? "Example posts" : "On the Board"}
      </SectionTitle>
      {posts.length ? (
        <ul className="stagger hscroll flex gap-3 md:gap-3.5 px-5 md:px-0 snap-x snap-mandatory scroll-px-5 md:scroll-px-0">
          {posts.map((p) => (
            <li key={p.id} className="snap-start shrink-0 w-[250px] md:w-[300px]">
              <PostCard post={p} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyCard title="Nothing posted near you yet" body="Need a drummer, a sub for Saturday, or someone to write with? Post it first." href="/board/new" cta="Post on the Board" />
      )}
    </section>
  );
}

async function Early() {
  const [{ area }, stage] = await Promise.all([getTodayDeck(), getStage().catch(() => null)]);
  const early = area && area.nearby < EARLY_AREA ? area : null;
  return early ? <EarlyArea area={early} username={stage?.username} firstName={stage?.firstName} /> : null;
}

/** The musicians row while it loads: same size as the cards, so nothing moves when they arrive. */
function DeckSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading musicians near you" className="flex flex-col gap-3">
      <Bone className="mx-5 md:mx-0 h-5 w-44" />
      <div className="flex gap-2.5 md:gap-3.5 px-5 md:px-0 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="shrink-0 w-[200px] md:w-[230px] h-[272px] md:h-[310px] rounded-card-lg bg-stage skeleton-shimmer" />
        ))}
      </div>
    </section>
  );
}

function BoardRowSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading the Board" className="flex flex-col gap-3">
      <Bone className="mx-5 md:mx-0 h-5 w-36" />
      <div className="flex gap-3 md:gap-3.5 px-5 md:px-0 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div key={i} className="shrink-0 w-[250px] md:w-[300px] h-[150px] rounded-card-lg bg-stage skeleton-shimmer" />
        ))}
      </div>
    </section>
  );
}

function EmptyCard({ title, body, href, cta }: { title: string; body: string; href?: string; cta?: string }) {
  return (
    <div className="mx-5 md:mx-0 p-5 rounded-card-lg bg-stage border border-paper/8 flex flex-col gap-2 items-start">
      <span className="text-body font-semibold">{title}</span>
      <span className="text-subhead text-smoke text-pretty">{body}</span>
      {href && cta && (
        <Link href={href} className={buttonClass("primary", "sm", "mt-1")}>
          {cta}
        </Link>
      )}
    </div>
  );
}
