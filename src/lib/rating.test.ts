import { test } from "node:test";
import assert from "node:assert/strict";
import { isBackAndForth, ratingAllowed } from "./rating-rules.ts";

const DAY = 86_400_000;
const now = Date.UTC(2027, 0, 20);

test("a first good moment can ask right away", () => {
  assert.equal(ratingAllowed({ asks: [] }, now, "/messages/maya"), true);
  assert.equal(ratingAllowed({ asks: [] }, now, "/discover"), true);
});

test("never during sign-up or sign-in", () => {
  for (const p of ["/", "/onboarding/basics", "/auth/verify", "/join/abc"]) assert.equal(ratingAllowed({ asks: [] }, now, p), false, p);
});

test("two weeks between asks, 3 a year", () => {
  assert.equal(ratingAllowed({ asks: [now - 5 * DAY] }, now, "/board"), false);
  assert.equal(ratingAllowed({ asks: [now - 15 * DAY] }, now, "/board"), true);
  assert.equal(ratingAllowed({ asks: [now - 300 * DAY, now - 200 * DAY, now - 100 * DAY] }, now, "/board"), false);
  assert.equal(ratingAllowed({ asks: [now - 400 * DAY, now - 200 * DAY, now - 100 * DAY] }, now, "/board"), true);
});

test("a back and forth needs their reply after yours", () => {
  const me = { mine: true };
  const them = { mine: false };
  assert.equal(isBackAndForth([them, me, them]), true);
  assert.equal(isBackAndForth([me, them]), false);
  assert.equal(isBackAndForth([them, them, them]), false);
  assert.equal(isBackAndForth([them, me, them, me]), false);
});
