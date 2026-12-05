"use client";

import { useEffect, useState } from "react";

/**
 * Lights the page in the color of what's on it, the way Apple Music's Now Playing takes its colors
 * from the album art: a musician's photo, your own photo, a Board post's kind. Pass `color` when
 * it is known, or `photo` to read the photo's own average color in the browser.
 * Sets --page-glow (the stage glow at the top, see .area-glow) and --page-tone (a dark wash of
 * the color that pages use behind their content) while the page is open.
 */
export function PageGlow({ color, photo }: { color?: string; photo?: string | null }) {
  const fromPhoto = usePhotoColor(color ? null : photo);
  const c = color ?? fromPhoto;
  useEffect(() => {
    if (!c) return;
    const root = document.documentElement.style;
    root.setProperty("--page-glow", c);
    root.setProperty("--page-tone", `color-mix(in oklab, ${c} 22%, var(--color-ink))`);
    return () => {
      root.removeProperty("--page-glow");
      root.removeProperty("--page-tone");
    };
  }, [c]);
  if (!c) return null;
  return (
    <div
      aria-hidden="true"
      className="page-tone pointer-events-none fixed inset-x-0 top-0 h-[900px] -z-10 animate-[screen-fade_var(--duration-slow)_ease-out_backwards]"
    />
  );
}

/** The photo's average color, lifted so it reads as light on a dark stage. Null until known or if it can't be read. */
function usePhotoColor(src?: string | null) {
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    if (!src) return;
    let live = true;
    const img = new Image();
    // Through our own image optimizer, so the picture is same-origin and readable.
    img.src = src.startsWith("/") && !src.startsWith("/_next") ? src : `/_next/image?url=${encodeURIComponent(src)}&w=64&q=50`;
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 12;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 12, 12);
        const d = ctx.getImageData(0, 0, 12, 12).data;
        // Weight saturated pixels more, so a red guitar beats a gray wall.
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const max = Math.max(d[i], d[i + 1], d[i + 2]);
          const min = Math.min(d[i], d[i + 1], d[i + 2]);
          const k = 1 + ((max - min) / 255) * 6;
          r += d[i] * k;
          g += d[i + 1] * k;
          b += d[i + 2] * k;
          w += k;
        }
        if (live && w) setColor(`oklch(from rgb(${Math.round(r / w)} ${Math.round(g / w)} ${Math.round(b / w)}) max(l, 0.62) max(c, 0.06) h)`);
      } catch {
        // A photo we can't read: the page keeps its usual glow.
      }
    };
    return () => {
      live = false;
    };
  }, [src]);
  return color;
}
