"use client";

import { useEffect, useState } from "react";
import { nativePush } from "@/lib/native";

/**
 * The Messages badge: how many chats are waiting on you (src/app/api/unread). One shared count
 * for the phone tab bar and the desktop top bar. Checked when the app opens or comes back to the
 * front, when a notification arrives, and on navigation (at most every 20 seconds, but always
 * right after leaving a chat, since reading it changes the count).
 */
let count = 0;
let last = 0;
let wired = false;
const listeners = new Set<(n: number) => void>();

function check(force = false) {
  if (!force && Date.now() - last < 20_000) return;
  last = Date.now();
  fetch("/api/unread", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { count?: number } | null) => {
      if (!j || typeof j.count !== "number" || j.count === count) return;
      count = j.count;
      listeners.forEach((l) => l(count));
    })
    .catch(() => {});
}

function wire() {
  if (wired) return;
  wired = true;
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check(true));
  nativePush()?.addListener("notificationReceived", () => check(true)).catch(() => {});
}

let prevPath = "";

export function useUnread(path: string) {
  const [n, setN] = useState(count);
  useEffect(() => {
    wire();
    listeners.add(setN);
    setN(count);
    return () => void listeners.delete(setN);
  }, []);
  useEffect(() => {
    const leftChat = /^\/messages\/.+/.test(prevPath) && prevPath !== path;
    const first = !prevPath;
    prevPath = path;
    check(first || leftChat);
  }, [path]);
  return n;
}
