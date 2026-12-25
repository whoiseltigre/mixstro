import { activityLabel } from "@/lib/presence";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityBadge } from "@/components/activity";
import { ArtistAvatar } from "@/components/artist-avatar";
import { ProjectList } from "@/components/project-list";
import { PersonPhoto } from "@/components/person-photo";
import { SafetyMenu } from "@/components/safety-menu";
import { Button, ButtonLink, VerifiedMark } from "@/components/ui";
import { HeroBackButton, HeroUnderlay } from "@/components/hero";
import { PageGlow } from "@/components/page-glow";
import { getProjects } from "@/lib/projects-server";
import { getProfileExtras } from "@/lib/profile-extras";
import { HighlightList, OpenToChips, ProfileLinks } from "@/components/profile-extras";
import { openToLabels } from "@/lib/open-to";
import { ClipCard } from "@/components/clip-card";
import { getProfile } from "@/lib/people";
import { getMutuals } from "@/lib/network";
import { MutualsRow } from "@/components/network";
import { QuickReplies } from "@/components/quick-replies";
import { isExpired } from "@/lib/people";
import { ConnectButton } from "./connect-button";
import { PromptCards } from "@/components/prompt-cards";
import { SharePage } from "@/components/share-page";
import { requestOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const view = await getProfile((await params).username);
  return { title: view ? `${view.person.name} · Mixstro` : "Mixstro" };
}

export default async function Profile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const view = await getProfile(username);
  if (!view) notFound();
  const { person: m, connection, viewerId } = view;
  const first = m.name.split(" ")[0];
  const [projects, extras, mutuals] = await Promise.all([getProjects(m), getProfileExtras(m), getMutuals(m)]);
  // Your own profile shares every artist with you: no "Shared" rings there.
  const sharedIds = new Set(m.id === viewerId ? [] : m.shared.map((a) => a.id));
  const expired = connection?.status === "pending" && isExpired(connection.created_at);
  const status = !connection
    ? "none"
    : connection.status === "accepted"
      ? "connected"
      : connection.status === "declined"
        ? connection.from_id === viewerId
          ? "declined"
          : "passed"
        : connection.status === "passed"
          ? "passed"
        : expired
          ? connection.from_id === viewerId
            ? "expired"
            : "passed"
          : connection.from_id === viewerId
            ? "sent"
            : "asked";

  return (
    <main className="pb-16 md:pt-6 md:max-w-[760px] md:mx-auto lg:max-w-none lg:mx-0 lg:grid lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:gap-x-12 lg:items-start">
      {/* Wide screens: the photo, who they are and Connect stay pinned on the left; their music scrolls on the right. */}
      <PageGlow photo={m.photo} />
      <div className="lg:sticky lg:top-[96px]">
      <div className="relative h-[330px] md:h-[420px] lg:h-[460px] md:rounded-sheet md:overflow-hidden">
        <div data-hero={m.username} className="absolute inset-0 overflow-hidden md:rounded-sheet">
          <PersonPhoto person={m} priority sizes="(min-width: 768px) 760px, 100vw" initialsSize={88} className="object-[50%_40%]" under={<HeroUnderlay heroKey={m.username} />} />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[170px] bg-gradient-to-b from-ink/0 to-ink [view-transition-name:hero-shade]" />
        <div className="absolute inset-x-5 top-0 pt-safe mt-2 flex justify-between [view-transition-name:hero-controls]">
          <HeroBackButton heroKey={m.username} href="/discover" />
          {!m.sample && <SafetyMenu username={m.username} name={m.name} />}
        </div>
      </div>

      <div className="relative -mt-20 px-5 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 [view-transition-name:hero-title]">
          <span className="eyebrow text-smoke">
            {[m.instrument, m.genres, m.neighborhood, m.distanceMi ? `${m.distanceMi.toLocaleString("en-US")} mi` : ""].filter(Boolean).join(" · ")}
          </span>
          <h1 className="headline text-display-lg lg:text-display leading-[0.98] flex items-center gap-2">
            {m.name}
            {m.verified && <VerifiedMark size={26} className="text-paper" />}
            {m.sample && <span className="ml-1 inline-flex h-7 px-3 items-center rounded-full bg-paper/12 text-footnote font-semibold tracking-normal text-paper">Example</span>}
          </h1>
        </div>
        {/* One quiet line of facts instead of a row of pills. */}
        <p className="text-subhead text-paper/80 flex flex-wrap items-center gap-x-2 gap-y-1">
          {[
            // Only what they told us, and only once: their Open to chips below are the exact answer, so
            // the broad "Open to paid and session work" line would just say it again (or contradict it).
            m.goals?.length && !openToLabels(extras.openTo).length ? <span key="l">{m.lookingFor}</span> : null,
            // Examples never claim to be active: they aren't people.
            !m.sample && m.lastActiveAt && activityLabel(m.lastActiveAt) && <ActivityBadge key="a" lastActiveAt={m.lastActiveAt} />,
            m.replyLabel && (
              <span key="r" className="text-gel-teal">
                {m.replyLabel}
              </span>
            ),
          ]
            .filter(Boolean)
            .flatMap((el, i) => (i ? [<span key={`d${i}`} aria-hidden="true" className="text-smoke">·</span>, el] : [el]))}
        </p>
        {m.bio && <p className="text-body leading-[1.5] text-paper/90 text-pretty whitespace-pre-line max-w-[560px]">{m.bio}</p>}
        <OpenToChips ids={extras.openTo} rate={extras.rate} />
        <ProfileLinks links={extras.links} />
        {!m.sample && <MutualsRow mutuals={mutuals} first={first} />}
        {status === "asked" && <QuickReplies otherId={m.id} username={m.username} first={first} note={connection?.note} about={connection?.about} />}
        {status === "expired" && <p className="text-subhead text-smoke">{first} didn&apos;t answer within a week, so that Connect closed. No hard feelings.</p>}
        {status === "declined" && <p className="text-subhead text-smoke">{first} said it&apos;s not the right fit this time. Good luck out there.</p>}
        {m.sample && (
          <div className="rounded-card-lg bg-stage border border-paper/10 p-4 flex flex-col gap-2">
            <p className="text-callout font-semibold">This is an example.</p>
            <p className="text-subhead text-smoke text-pretty">Real musicians near you show up here as they join. You can&apos;t Connect with or message an example.</p>
            <Link href="/discover" className="press self-start min-h-11 flex items-center text-subhead font-semibold underline">Back to Home</Link>
          </div>
        )}
        {!m.sample && (
        <div className="flex gap-2.5">
          {m.id === viewerId ? null : status === "connected" ? (
            <ButtonLink href={`/messages/${m.username}`} className="h-12 text-body">Message {first}</ButtonLink>
          ) : status === "sent" ? (
            <Button disabled className="h-12 text-body">Request sent</Button>
          ) : status === "passed" || status === "declined" || status === "expired" ? null : (
            <ConnectButton person={m} asked={status === "asked"} label={status === "asked" ? `Connect with ${first}` : "Connect"} />
          )}
          {!viewerId && (
            <ButtonLink href={`/messages/${m.username}`} variant="glass" className="h-12 text-body">Message</ButtonLink>
          )}
          <SharePage username={m.username} firstName={first} mine={m.id === viewerId} url={`${await requestOrigin()}/@${m.username}`} label={m.id === viewerId ? "Share your page" : undefined} className="h-12 shrink-0" />
        </div>
        )}
        {m.id === viewerId && !m.sample && (
          <SeenByOthers
            missing={[
              !m.photo && { label: "Add a photo", href: "/me" },
              !extras.clips.length && { label: "Add a song or clip", href: "/me/build" },
              !m.bio && { label: "Write a line about you", href: "/me" },
              !m.prompts?.length && { label: "Answer a prompt", href: "/me" },
              !extras.openTo.length && { label: "Say what you're open to", href: "/me" },
            ].filter((x): x is { label: string; href: string } => Boolean(x))}
          />
        )}
      </div>
      </div>

      <div className="px-5 lg:px-0 pt-4 lg:pt-0 flex flex-col gap-4 lg:gap-6 min-w-0">
        {/* Their songs and clips first: musicians listen before they reply. */}
        {extras.clips.length > 0 && (
          <section className="flex flex-col gap-3 pt-3 lg:pt-0">
            <h2 className="text-title3 font-semibold tracking-[-0.01em]">Songs and clips</h2>
            <div className="hscroll flex gap-2.5 -mx-5 px-5 lg:mx-0 lg:px-0 lg:flex-wrap items-start">
              {extras.clips.map((c) => (
                <ClipCard key={c.url} clip={c} />
              ))}
            </div>
          </section>
        )}

        {m.prompts && m.prompts.length > 0 && (
          <div className="pt-3 lg:pt-0">
            <PromptCards prompts={m.prompts} person={m} canConnect={status === "none" && m.id !== viewerId && !m.sample} />
          </div>
        )}

        {projects.length > 0 && (
          <div className="pt-3 lg:pt-0">
            <ProjectList projects={projects} addedBy={m.sample ? undefined : first} />
          </div>
        )}

        {extras.highlights.length > 0 && (
          <div className="pt-2">
            <HighlightList items={extras.highlights} />
          </div>
        )}

        <section className="flex flex-col gap-2.5 pt-2">
          <div className="flex justify-between items-baseline">
            <h2 className="text-title3 font-semibold tracking-[-0.01em]">Influences</h2>
            {sharedIds.size > 0 && <span className="text-footnote text-smoke">{sharedIds.size} shared</span>}
          </div>
          <div className="hscroll flex gap-4 -mx-5 px-5 lg:mx-0 lg:px-0 lg:flex-wrap">
            {m.influences.map((a) => {
              const shared = sharedIds.has(a.id);
              return (
                <div key={a.id} className="w-[88px] shrink-0 flex flex-col items-center gap-2">
                  <span className="rounded-full p-[2px]" style={{ background: shared ? "var(--gel)" : "transparent" }}>
                    <span className="block rounded-full border-2 border-ink">
                      <ArtistAvatar artist={a} size={80} />
                    </span>
                  </span>
                  <span className="flex flex-col items-center w-full">
                    <span className="text-footnote font-semibold text-center leading-tight line-clamp-2 max-w-full">{a.name}</span>
                    {shared && <span className="mt-0.5 text-caption text-smoke">Shared</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

      </div>
    </main>
  );
}

/**
 * On your own profile: a note that this is what other musicians see, and the few things that would
 * make it worth answering, each one tap from where you add it. Nothing missing: just the note.
 */
function SeenByOthers({ missing }: { missing: { label: string; href: string }[] }) {
  return (
    <section aria-label="Your profile preview" className="rounded-card-lg bg-stage border border-paper/10 p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-callout font-semibold">This is how other musicians see you</span>
        <span className="text-footnote text-smoke">
          {missing.length ? "Add these so musicians have something to answer." : "Everything's here. Nice."}
        </span>
      </div>
      {missing.length > 0 && (
        <ul className="flex flex-col">
          {missing.map((x) => (
            <li key={x.label}>
              <Link href={x.href} className="press min-h-11 flex items-center gap-3 border-t border-paper/8 text-subhead font-medium">
                <span className="size-2 rounded-full bg-gel-peach shrink-0" aria-hidden="true" />
                <span className="flex-1">{x.label}</span>
                <span aria-hidden="true" className="text-smoke">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
