import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL, authorPath, AUTHORS } from "@/lib/blog";
import { CONTACT_EMAIL } from "@/lib/stores";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/about" },
  title: "About Mixstro",
  description: "Why Mixstro exists and who makes it: a free place for musicians to show every band they've played in and find the next one.",
  openGraph: { type: "website", url: "/about", title: "About Mixstro", images: [{ url: "/site/v1/og-card.jpg", width: 1200, height: 630 }] },
};

export default function AboutPage() {
  const taylor = AUTHORS["Taylor Greigh"];
  return (
    <main>
      <div className="mxb-glow" aria-hidden="true" />
      <section className="mxb-hero mxb-wrap">
        <h1>Why Mixstro exists.</h1>
        <p className="mx-lede">A musician&apos;s history ends up scattered across old band pages, dead links and group chats. We think it belongs on one page.</p>
      </section>
      <div className="mxb-wrap mx-page">
        <section className="mx-block">
          <h2>Your whole music story, in one link</h2>
          <p>
            On Mixstro you list every band you&apos;ve played in, with the songs you made together, and the bandmates who were there can
            confirm it. Send that page to a band that needs a bass player and they can hear you in five seconds.
          </p>
          <p>
            When you&apos;re ready for the next project, the same profile helps you find people who love the music you love and want to
            play as often as you do. It&apos;s not a dating app and there&apos;s no swiping.
          </p>
        </section>
        <section className="mx-block">
          <h2>Who makes it</h2>
          <p>
            Mixstro is made by{" "}
            <a className="inline" href="https://greighlabs.com">Greigh Labs</a>, a small studio in Austin, Texas. It was started by{" "}
            <Link className="inline" href={authorPath(taylor)}>Taylor Greigh</Link>, a guitarist who has been playing in bands for more than
            20 years.
          </p>
        </section>
        <section className="mx-block">
          <h2>Free to use, including messages</h2>
          <p>
            Making a profile, finding musicians and messaging them are free. Mixstro runs on the web, iPhone and Android with the same
            account.
          </p>
        </section>
        <section className="mx-block">
          <h2>Get in touch</h2>
          <p>
            Questions, ideas or press: email <a className="inline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or see the{" "}
            <Link className="inline" href="/contact">contact page</Link>.
          </p>
        </section>
      </div>
    </main>
  );
}
