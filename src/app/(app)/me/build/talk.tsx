"use client";

import { useEffect, useRef, useState } from "react";
import { BackButton, Button, cx } from "@/components/ui";
import type { Heard } from "@/lib/profile-talk";

export type { Heard };

/**
 * "Talk your profile": for musicians with nothing online yet. Tap the mic and talk for a minute
 * (the browser writes it down as you go; where it can't, the keyboard's own mic works the same),
 * then Mixstro picks out what you play, your bands and who you love. See lib/profile-talk.ts.
 */

const PROMPTS = ["What you play, and for how long", "Bands you've been in, with rough years", "Who you love or get compared to"];

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return R ? new R() : null;
}

export function TalkProfile({ onBack, onHeard }: { onBack: () => void; onHeard: (h: Heard) => void }) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    setCanListen(Boolean(makeRecognition()));
    return () => rec.current?.stop();
  }, []);

  function toggleMic() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = makeRecognition();
    if (!r) return;
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || "en-US";
    r.onresult = (e) => {
      let done = "";
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) done += piece;
        else live += piece;
      }
      if (done) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${done.trim()}`);
      setInterim(live);
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
    };
    r.onerror = () => setError("The mic stopped. You can keep going by typing.");
    rec.current = r;
    setError(undefined);
    r.start();
    setListening(true);
  }

  async function fill() {
    rec.current?.stop();
    const said = `${text} ${interim}`.trim();
    if (said.length < 8) return;
    setWorking(true);
    setError(undefined);
    try {
      const res = await fetch("/api/profile/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: said }) });
      const { heard } = (await res.json()) as { heard: Heard | null };
      if (heard && (heard.instruments.length || heard.bands.length || heard.influences.length)) {
        onHeard(heard);
        return;
      }
      setError(res.status === 429 ? "That's a lot of tries for one hour. Give it a few minutes." : "We couldn't pick out your bands or instruments. Try naming them, like “I play drums in The Shakes since 2019.”");
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    }
    setWorking(false);
  }

  const shown = interim ? `${text}${text ? " " : ""}${interim}` : text;

  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-44 md:pb-24 flex flex-col gap-6 md:max-w-[520px] md:mx-auto">
      <div className="mt-2 flex flex-col gap-5">
        <BackButton onClick={onBack} />
        <div className="flex flex-col gap-2">
          <h1 className="headline text-display">Tell us about your music</h1>
          <p className="text-callout text-smoke leading-snug">Talk for a minute like you would at a jam. We&apos;ll fill in your profile from what you say.</p>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {PROMPTS.map((p, i) => (
          <li key={p} className="flex items-center gap-3 text-callout">
            <span className="size-6 rounded-full bg-gel-pink/20 text-gel-pink text-caption font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            {p}
          </li>
        ))}
      </ul>

      {canListen && (
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            onClick={toggleMic}
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Start talking"}
            className={cx("press relative size-24 rounded-full flex items-center justify-center transition", listening ? "bg-gel-pink text-ink" : "bg-paper text-ink")}
          >
            {listening && <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gel-pink/40 animate-ping" />}
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="relative">
              {listening ? (
                <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
              ) : (
                <>
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </>
              )}
            </svg>
          </button>
          <span className="text-subhead text-smoke">{listening ? "Listening… tap to stop" : text ? "Tap to keep talking" : "Tap and start talking"}</span>
        </div>
      )}

      <label className="flex flex-col gap-2">
        <span className="text-footnote text-smoke">{canListen ? "What we heard (fix anything we got wrong)" : "Type it, or tap the mic on your keyboard and talk"}</span>
        <textarea
          value={shown}
          onChange={(e) => {
            setInterim("");
            setText(e.target.value);
          }}
          rows={canListen ? 4 : 8}
          maxLength={4000}
          placeholder="I've played drums for 12 years. I was in The Shakes from 2015 to 2019 and now I play in Night Bus. I grew up on Wilco and Radiohead…"
          className="field rounded-card p-4 text-body leading-snug resize-none"
        />
      </label>

      {error && <p className="text-subhead text-smoke">{error}</p>}

      <div className="fixed md:static inset-x-0 bottom-0 px-5 md:px-0 pt-3 pb-tabbar md:pb-0 bg-gradient-to-t from-ink via-ink to-transparent">
        <Button onClick={fill} disabled={working || shown.trim().length < 8} className="w-full">
          {working ? "Filling in your profile…" : "Fill in my profile"}
        </Button>
      </div>
    </main>
  );
}
