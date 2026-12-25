import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy Policy · Mixstro" };

// Plain-language draft. Have it reviewed before public launch.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 25, 2026">
      <p>Mixstro helps musicians find each other. This page explains what we collect, why, and the choices you have.</p>
      <section>
        <h2>What we collect</h2>
        <p>
          Your email address, or your name, email and profile photo from Google or Apple if you sign in with them (Apple lets you hide your email). Your confirmation that
          you are 18 or older, and when you gave it. The profile you build: first name, username, photo, instruments, genres, influences, goals, general area, and
          the links you add to your clips. Messages and connection requests you send, feedback and survey answers you give us, and
          basic usage data such as which days you open the app and when you share your page. If you turn on notifications, a push token for your device or browser, so we can send them.
        </p>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>
          To run your account, suggest musicians you might want to play with, show your profile to other members, deliver your
          messages, keep Mixstro safe, and send sign-in codes. We also count how Mixstro is used (for example, which link or ad brought
          new members, and how many get a reply in their first week) to decide what to improve. Those counts stay with us: no ad trackers, and we do not
          sell your personal information.
        </p>
      </section>
      <section>
        <h2>What other members see</h2>
        <p>
          Your profile is visible to signed-in members once you finish setting it up. We show your general area, never your exact
          location. Your email is never shown. Messages are visible only to the people in the conversation.
        </p>
      </section>
      <section>
        <h2>Services we rely on</h2>
        <p>
          We store data with Supabase, run the site on Cloudflare, send email through Resend, and offer sign-in with Google and Apple. Notifications in the iPhone and Android apps are delivered through Google Firebase Cloud Messaging and Apple Push Notification service, which receive the notification text and your device&apos;s push token. Clips you add are played through
          the platform they come from (for example YouTube, TikTok, Instagram, SoundCloud, Spotify, or Apple Music), which may set
          its own cookies under its own policy.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can edit your profile at any time, and delete your account and data yourself in Settings (see{" "}
          <a href="/delete-account">how to delete your account</a>). You can also ask us to export or delete it by emailing
          privacy@mixstro.com.
        </p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions? Email privacy@mixstro.com.</p>
      </section>
    </LegalPage>
  );
}
