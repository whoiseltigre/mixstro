import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, Wordmark } from "@/components/ui";
import { getViewer } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { ConfirmSpot } from "./confirm";
import { FadeImg } from "@/components/fade-image";

/**
 * "Confirm your spot": where a bandmate tag lands. Members confirm in one tap; anyone
 * else joins Mixstro first (the link is remembered) and confirms after signing up.
 */

export const dynamic = "force-dynamic";

type Invite = {
  band: string;
  status: "pending" | "confirmed" | "declined";
  for_someone_else: boolean;
  from: { username: string; first_name: string; avatar_url: string | null };
  start_year: number | null;
  end_year: number | null;
  members: number;
  /** From the band-link update on; missing before the database has it. */
  shared?: boolean;
  photo?: string | null;
  band_id?: number;
  people?: { first_name: string; avatar_url: string | null }[];
  member?: boolean;
  request?: "pending" | "approved" | "declined" | null;
};

/** Demo mode (no database): one sample band link, so the screen can be seen and tested. */
const DEMO_TOKEN = "0".repeat(32);
const DEMO: Invite = {
  band: "Night Shift",
  status: "pending",
  for_someone_else: false,
  from: { username: "maya", first_name: "Maya", avatar_url: "/photos/bass-blue.jpg" },
  start_year: 2022,
  end_year: null,
  members: 2,
  shared: true,
  photo: "/photos/rock-red.jpg",
  people: [
    { first_name: "Maya", avatar_url: "/photos/bass-blue.jpg" },
    { first_name: "Eli", avatar_url: "/photos/eli-stage.jpg" },
  ],
};

type Params = { params: Promise<{ token: string }> };

async function load(token: string): Promise<Invite | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const supabase = await createClient();
  if (!supabase) return token === DEMO_TOKEN ? DEMO : null;
  const { data } = await supabase.rpc("band_invite", { p_token: token });
  return (data as Invite | null) ?? null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const invite = await load((await params).token);
  if (!invite) return { title: "Mixstro" };
  const title = invite.shared ? `Join ${invite.band} on Mixstro` : `${invite.from.first_name} added you to ${invite.band}`;
  return { title, description: "Confirm your spot on Mixstro and the band shows on your profile too.", openGraph: { title, siteName: "Mixstro" }, robots: { index: false } };
}

export default async function Join({ params }: Params) {
  const { token } = await params;
  const invite = await load(token);
  if (!invite) notFound();
  const viewer = await getViewer();
  const years = invite.start_year ? (invite.end_year === null ? `${invite.start_year} to now` : invite.end_year === invite.start_year ? `${invite.start_year}` : `${invite.start_year} to ${invite.end_year}`) : "";
  const others = invite.members - 1;
  const people = invite.people ?? [];
  const names = people.map((p) => p.first_name);
  const lineup = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}${invite.members > names.length ? ` and ${invite.members - names.length} more` : ""} are in` : others > 0 ? `${invite.from.first_name} and ${others} other${others === 1 ? "" : "s"} confirmed` : "";
  const waiting = invite.shared && invite.request === "pending";

  return (
    <main className="min-h-dvh flex flex-col items-center px-5 pt-safe pb-safe">
      <header className="w-full max-w-[440px] mt-5 flex justify-center">
        <Link href="/" aria-label="Mixstro home">
          <Wordmark size={26} />
        </Link>
      </header>
      <div className="w-full max-w-[440px] my-auto py-10 flex flex-col gap-6">
        <div className="p-px bg-gel-violet/50 rounded-sheet">
          <div className="rounded-[26.5px] bg-stage overflow-hidden flex flex-col items-center text-center">
            {invite.photo ? (
              <span className="relative w-full aspect-[16/10] bg-riser">
                <FadeImg src={invite.photo} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
                <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,var(--color-stage))]" />
              </span>
            ) : null}
            <div className={`px-6 pb-6 flex flex-col items-center gap-4 ${invite.photo ? "-mt-9 relative" : "pt-6"}`}>
              {people.length > 1 ? (
                <span className="flex -space-x-3">
                  {people.map((p, i) => (
                    <span key={i} className="relative size-14 rounded-full overflow-hidden bg-riser border-2 border-stage">
                      {p.avatar_url && <FadeImg src={p.avatar_url} alt={p.first_name} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="relative size-20 rounded-full overflow-hidden bg-riser border-2 border-stage">
                  {invite.from.avatar_url && <FadeImg src={invite.from.avatar_url} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
                </span>
              )}
              <h1 className="headline text-display-sm leading-[1.05] text-balance">
                {waiting ? `You asked to join ${invite.band}` : invite.shared ? `${invite.from.first_name} invited you to ${invite.band}` : `${invite.from.first_name} added you to ${invite.band}`}
              </h1>
              <p className="text-callout text-smoke text-pretty">
                {[years, lineup].filter(Boolean).join(" · ")}
                {years || lineup ? <br /> : null}
                {waiting
                  ? `You're in as soon as ${invite.from.first_name} or a bandmate says yes. We'll let you know.`
                  : invite.shared
                    ? "Ask to join and a bandmate lets you in. Then the band shows on your profile too, with everyone who played in it."
                    : "Confirm your spot and the band shows on your profile too, with everyone who played in it."}
              </p>
            </div>
          </div>
        </div>

        {invite.member ? (
          <ButtonLink href={invite.band_id ? `/bands/${invite.band_id}` : "/me"} className="h-12 text-body">You&apos;re in this band. Open it</ButtonLink>
        ) : waiting ? (
          <ButtonLink href="/me" variant="glass" className="h-12 text-body">Go to your profile</ButtonLink>
        ) : invite.shared && invite.request === "declined" ? (
          <p className="text-callout text-smoke text-center">This band link isn&apos;t open to you.</p>
        ) : invite.status !== "pending" ? (
          <div className="flex flex-col gap-3 text-center">
            <p className="text-callout text-smoke">{invite.shared ? `This link has closed. Ask ${invite.from.first_name} for the band's new one.` : `This link was already used. Ask ${invite.from.first_name} to send you a new one.`}</p>
            <ButtonLink href={viewer ? "/me" : "/"} variant="glass" className="h-12 text-body">{viewer ? "Go to your profile" : "Open Mixstro"}</ButtonLink>
          </div>
        ) : invite.for_someone_else && viewer ? (
          <p className="text-callout text-smoke text-center">This invite was sent to someone else.</p>
        ) : viewer?.profile?.onboarded_at ? (
          <ConfirmSpot token={token} band={invite.band} canDecline={!invite.for_someone_else && !invite.shared} shared={!!invite.shared} />
        ) : (
          <div className="flex flex-col gap-3">
            <ButtonLink href={viewer ? "/onboarding/basics" : "/"} className="h-12 text-body">Join Mixstro to confirm</ButtonLink>
            <p className="text-footnote text-smoke text-center text-pretty">
              Free, and it takes about two minutes. Make your music page, then we bring you straight back here.
            </p>
          </div>
        )}

        <Link href={`/@${invite.from.username}`} className="text-subhead text-smoke underline underline-offset-4 self-center">
          See {invite.from.first_name}&apos;s music page
        </Link>
      </div>
    </main>
  );
}
