import { test } from "node:test";
import assert from "node:assert/strict";
import { bearerMatches, chicagoWindow, chicagoYesterday, countBy, isDay } from "./report-day.ts";

test("a Chicago day runs midnight to midnight local time, in winter and summer", () => {
  assert.deepEqual(chicagoWindow("2026-12-12"), { start: "2026-12-12T06:00:00.000Z", end: "2026-12-13T06:00:00.000Z" });
  assert.deepEqual(chicagoWindow("2026-07-04"), { start: "2026-07-04T05:00:00.000Z", end: "2026-07-05T05:00:00.000Z" });
  // The day clocks go back is 25 hours long.
  assert.deepEqual(chicagoWindow("2026-11-01"), { start: "2026-11-01T05:00:00.000Z", end: "2026-11-02T06:00:00.000Z" });
});

test("yesterday is the Chicago calendar's yesterday", () => {
  assert.equal(chicagoYesterday(new Date("2026-12-13T05:30:00Z")), "2026-12-11"); // still Dec 12, 11:30 PM in Chicago
  assert.equal(chicagoYesterday(new Date("2026-12-13T06:30:00Z")), "2026-12-12");
});

test("days, sources and the key are checked strictly", () => {
  assert.equal(isDay("2026-12-12"), true);
  assert.equal(isDay("12/12/2026"), false);
  assert.deepEqual(countBy(["share", null, "share", "page"]), { share: 2, direct: 1, page: 1 });
  const word = "r".repeat(24);
  assert.equal(bearerMatches(`Bearer ${word}`, word), true);
  assert.equal(bearerMatches(`Bearer ${word}x`, word), false);
  assert.equal(bearerMatches(`Bearer ${word}`, undefined), false);
  assert.equal(bearerMatches(null, word), false);
});
