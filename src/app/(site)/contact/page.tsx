import type { Metadata } from "next";
import { SITE_URL } from "@/lib/blog";
import { CONTACT_EMAIL } from "@/lib/stores";

const APP = "https://app.mixstro.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/contact" },
  title: "Contact Mixstro",
  description: `Email ${CONTACT_EMAIL} with questions, bugs, ideas or press requests. A real person reads every message.`,
  openGraph: { type: "website", url: "/contact", title: "Contact Mixstro", images: [{ url: "/site/v1/og-card.jpg", width: 1200, height: 630 }] },
};

export default function ContactPage() {
  return (
    <main>
      <div className="mxb-glow" aria-hidden="true" />
      <section className="mxb-hero mxb-wrap">
        <h1>Say hello.</h1>
        <p className="mx-lede">Questions, bugs, ideas or press. A real person reads every email and usually answers within a day.</p>
        <a className="mx-mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </section>
      <div className="mxb-wrap mx-page">
        <div className="mx-list mx-block">
          <div>
            <b>Help with your account</b>
            <span>
              Signing in, notifications and deleting your account are covered on the <a className="inline" href={`${APP}/support`}>help page</a>.
            </span>
          </div>
          <div>
            <b>Something feels wrong</b>
            <span>Every profile and message has Report and Block. For anything urgent, email us as well.</span>
          </div>
          <div>
            <b>Privacy questions</b>
            <span>
              Read the <a className="inline" href={`${APP}/privacy`}>privacy policy</a> or email privacy@mixstro.com.
            </span>
          </div>
          <div>
            <b>Press and partners</b>
            <span>Writing about musicians, running a venue or a music school? Same address, we&apos;d love to hear from you.</span>
          </div>
        </div>
      </div>
    </main>
  );
}
