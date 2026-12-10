"use client";

import { useState } from "react";
import { PROVIDER_LABEL, type ParsedClip } from "@/lib/clips";
import { FadeImg } from "@/components/fade-image";
import { useDetails } from "@/components/player";

const SIZE = { wide: "w-[260px] aspect-video", tall: "w-[150px] aspect-[9/16]", square: "w-[200px] aspect-square" };
const AUTOPLAY = new Set(["youtube", "tiktok"]);
/** Links that come with no picture of their own: we look up the cover art and the song's name. */
const LOOKUP = new Set(["apple_music", "spotify", "soundcloud", "bandcamp"]);

/** Shows a lightweight poster first and loads the real player only on tap. */
export function ClipCard({ clip, onRemove }: { clip: ParsedClip; onRemove?: () => void }) {
  const [playing, setPlaying] = useState(false);
  const src = AUTOPLAY.has(clip.provider) ? `${clip.embed}${clip.embed.includes("?") ? "&" : "?"}autoplay=1` : clip.embed;
  const details = useDetails(!clip.thumb && LOOKUP.has(clip.provider) ? clip.url : undefined);
  const thumb = clip.thumb ?? details?.artwork;

  return (
    <div className={`relative shrink-0 rounded-2xl overflow-hidden bg-stage ${SIZE[clip.shape]}`}>
      {clip.provider === "upload" ? (
        <div className="absolute inset-0 flex flex-col justify-end gap-3 p-3" style={{ background: "linear-gradient(160deg, #292624, #0F0D0B)" }}>
          <Waveform />
          <audio src={clip.url} controls preload="metadata" className="w-full h-9" />
          <span className="absolute left-2 top-2 text-caption font-semibold px-2 py-0.5 rounded-full bg-ink/60">{PROVIDER_LABEL.upload}</span>
        </div>
      ) : !clip.embed ? (
        <a href={clip.url} target="_blank" rel="noopener noreferrer" aria-label={`Listen on ${PROVIDER_LABEL[clip.provider]}`} className="absolute inset-0 flex items-center justify-center">
          <span className="absolute inset-0" style={{ background: "linear-gradient(160deg, #292624, #0F0D0B)" }} />
          <span className="relative glass h-10 px-4 rounded-full flex items-center text-footnote font-semibold">Listen on {PROVIDER_LABEL[clip.provider]}</span>
        </a>
      ) : playing ? (
        <iframe
          src={src}
          title={`${PROVIDER_LABEL[clip.provider]} clip`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label="Play clip" className="absolute inset-0 flex items-center justify-center">
          {thumb ? (
            <FadeImg src={thumb} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0" style={{ background: "linear-gradient(160deg, #292624, #0F0D0B)" }} />
          )}
          {details?.title && <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(15_13_11/0.85)_100%)]" />}
          <span className="relative glass size-12 rounded-full flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
          </span>
          {details?.title ? (
            <span className="absolute inset-x-3 bottom-2.5 flex flex-col text-left">
              <span className="text-subhead font-semibold truncate">{details.title}</span>
              <span className="text-footnote text-paper/70 truncate">
                {[details.artist, PROVIDER_LABEL[clip.provider]].filter(Boolean).join(" · ")}
              </span>
            </span>
          ) : (
            <span className="absolute left-2 bottom-2 text-caption font-semibold px-2 py-0.5 rounded-full bg-ink/60">
              {PROVIDER_LABEL[clip.provider]}
            </span>
          )}
        </button>
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove clip" className="hit-slop absolute right-2 top-2 glass size-7 rounded-full flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      )}
    </div>
  );
}

const BARS = [8, 14, 22, 12, 26, 18, 10, 20, 28, 14, 9, 22, 25, 13, 8, 19, 24, 12, 16, 26];

function Waveform() {
  return (
    <div aria-hidden="true" className="flex-1 flex items-center justify-center gap-[3px]">
      {BARS.map((h, i) => (
        <span key={i} className="w-[4px] rounded-full bg-paper/70" style={{ height: h * 2 }} />
      ))}
    </div>
  );
}
