import type { Metadata } from "next";
import Image from "next/image";
import { Wordmark } from "@/components/ui";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/people";
import { SignInButtons } from "./sign-in-buttons";

// app.mixstro.com's front door. The marketing homepage is mixstro.com; this page is the sign-in.
const DESCRIPTION = "Sign in to Mixstro or create your free profile. Put every band you've played in on one page and find bandmates, jams and gigs.";
export const metadata: Metadata = {
  metadataBase: new URL("https://app.mixstro.com"),
  title: "Sign in or join free · Mixstro",
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Mixstro",
    url: "/",
    title: "Mixstro: Where musicians meet",
    description: DESCRIPTION,
    images: [{ url: "https://mixstro.com/site/v1/og-card.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};

const HEADLINE = "headline text-display-md md:text-hero lg:text-[60px]";

export default async function Welcome({ searchParams }: { searchParams: Promise<{ code?: string; for?: string; band?: string }> }) {
  // If Supabase sends a sign-in back to the plain address, finish it like the normal callback does.
  const { code, for: why, band: bandParam } = await searchParams;
  // From "Claim <name>" in the band name generator: keep the name on screen through sign-in.
  // (The middleware also saves it, so signup starts as that band.)
  const band = typeof bandParam === "string" ? bandParam.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (code && /^[\w-]{8,200}$/.test(code)) redirect(`/auth/callback?code=${code}`);
  // Already signed in: straight to the app, or to signup if there's no profile yet.
  const viewer = await getViewer();
  if (viewer) redirect(viewer.profile?.onboarded_at ? "/discover" : "/onboarding/basics");
  return (
    <main className="relative min-h-dvh flex flex-col md:grid md:grid-cols-[1.1fr_1fr]">
      {/* Phones: the photo fills the top and fades into the sign-in. Wider screens: photo left, sign-in right. */}
      <div className="absolute inset-x-0 top-0 h-[64dvh] md:sticky md:top-0 md:h-dvh">
        <Image src="/photos/rock-red.jpg" alt="" fill priority sizes="(min-width: 768px) 55vw, 100vw" className="object-cover object-[50%_30%]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(15_13_11/0.55)_0%,rgb(15_13_11/0)_22%,rgb(15_13_11/0.65)_50%,#0F0D0B_78%)] md:bg-[linear-gradient(90deg,rgb(15_13_11/0)_55%,#0F0D0B_100%),linear-gradient(180deg,rgb(15_13_11/0.45)_0%,rgb(15_13_11/0)_25%)]" />
      </div>

      <div className="relative flex-1 flex flex-col md:min-h-dvh md:px-12 lg:px-20 md:py-12">
        <header className="pt-safe mt-6 flex justify-center md:mt-0 md:justify-start">
          <Wordmark size={30} />
        </header>

        <section className="mt-auto px-6 pb-safe flex flex-col gap-8 md:px-0 md:my-auto md:max-w-[420px]">
          <div className="flex flex-col gap-3.5">
            {band ? (
              <>
                <p className="text-footnote font-semibold text-smoke">Claim your band name</p>
                <h1 className={`${HEADLINE} text-balance [overflow-wrap:anywhere]`}>{band}</h1>
                <p className="max-w-[320px] md:max-w-[400px] text-body md:text-body-lg leading-[1.45] text-smoke text-pretty">
                  Sign in to save the name and give the band its own page. Then invite your bandmates or find the ones you&apos;re missing. Free.
                </p>
              </>
            ) : (
              <>
                <h1 className={HEADLINE}>
                  Where musicians
                  <br />
                  meet.
                </h1>
                <p className="max-w-[320px] md:max-w-[400px] text-body md:text-body-lg leading-[1.45] text-smoke text-pretty">
                  Show off your whole musical journey, find the people to start or fill out a band, and meet the musicians and gigs near you.
                </p>
              </>
            )}
            {why === "post" && (
              <p className="self-start rounded-tile bg-gel-blue/14 text-gel-blue text-footnote font-semibold px-3.5 py-2.5 text-pretty">
                Someone shared a Board post with you. Join free to see it.
              </p>
            )}
          </div>
          <SignInButtons />
        </section>
      </div>
    </main>
  );
}
