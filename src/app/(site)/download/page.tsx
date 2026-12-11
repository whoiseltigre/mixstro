import type { Metadata } from "next";
import { StoreBadges } from "@/components/site/store-badges";
import { SITE_URL } from "@/lib/blog";
import { ANDROID_URL, IOS_URL } from "@/lib/stores";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/download" },
  title: "Get the Mixstro app for iPhone and Android",
  description: "Mixstro is free on the App Store and Google Play. Get a notification the moment a musician writes back, and share your music page from anywhere.",
  openGraph: { type: "website", url: "/download", title: "Get the Mixstro app", images: [{ url: "/site/v1/og-card.jpg", width: 1200, height: 630 }] },
};

const PERKS = [
  { title: "Know when someone writes back", body: "Messages and band invites land as notifications, so a drummer isn't left waiting a week." },
  { title: "Your music page in your pocket", body: "Share your profile into a group chat, a Facebook group or a DM straight from your phone." },
  { title: "Same account everywhere", body: "Sign in with Apple, Google or your email. A profile you made on the web is already there." },
  { title: "Rather use a browser?", body: "Everything also works at app.mixstro.com on any computer or phone." },
];

export default function DownloadPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: "Mixstro",
    operatingSystem: "iOS, Android",
    applicationCategory: "SocialNetworkingApplication",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    sameAs: [IOS_URL, ANDROID_URL],
    url: `${SITE_URL}/download`,
  };
  return (
    <main>
      <div className="mxb-glow" aria-hidden="true" />
      <section className="mxb-hero mxb-wrap">
        <h1>Mixstro on your phone.</h1>
        <p className="mx-lede">Free on iPhone and Android. Same profile, same messages, plus a buzz when someone wants to play.</p>
        <StoreBadges height={54} className="mx-hero-stores" />
      </section>
      <div className="mxb-wrap mx-page">
        <section className="mx-get">
          <div>
            <h2>On a computer right now?</h2>
            <p>Point your phone&apos;s camera at the code. It opens this page there, and the right store is one tap away.</p>
            <StoreBadges height={44} />
          </div>
          <div className="mx-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/site/badges/download-qr.svg" alt="QR code for mixstro.com/download" width={156} height={156} />
            <span>Scan with your phone</span>
          </div>
        </section>
        <section className="mx-block">
          <h2>What the app adds</h2>
          <div className="mx-list">
            {PERKS.map((p) => (
              <div key={p.title}>
                <b>{p.title}</b>
                <span>{p.body}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    </main>
  );
}
