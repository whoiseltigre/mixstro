import { test } from "node:test";
import assert from "node:assert/strict";
import { ratingAllowed } from "./rating-rules.ts";

const DAY = 86_400_000;
const now = Date.UTC(2027, 0, 20);
const settled = { firstOpen: now - 10 * DAY, opens: 9, asks: 0, lastAsk: 0 };

test("the rating popup waits for a few days and app opens", () => {
  assert.equal(ratingAllowed(null, now, "/messages/maya"), false);
  assert.equal(ratingAllowed({ ...settled, firstOpen: now - 1 * DAY }, now, "/messages/maya"), false);
  assert.equal(ratingAllowed({ ...settled, opens: 2 }, now, "/messages/maya"), false);
  assert.equal(ratingAllowed(settled, now, "/messages/maya"), true);
});

test("never during sign-up or sign-in", () => {
  for (const p of ["/", "/onboarding/basics", "/auth/verify", "/join/abc"]) assert.equal(ratingAllowed(settled, now, p), false, p);
});

test("at most once every 4 months, 3 times ever", () => {
  assert.equal(ratingAllowed({ ...settled, asks: 1, lastAsk: now - 30 * DAY }, now, "/board"), false);
  assert.equal(ratingAllowed({ ...settled, asks: 1, lastAsk: now - 121 * DAY, firstOpen: now - 200 * DAY }, now, "/board"), true);
  assert.equal(ratingAllowed({ ...settled, asks: 3, lastAsk: now - 400 * DAY }, now, "/board"), false);
});
