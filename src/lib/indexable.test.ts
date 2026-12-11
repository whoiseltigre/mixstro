import { test } from "node:test";
import assert from "node:assert/strict";
import { bandIsIndexable, isPlaceholderBandName, profileIsIndexable } from "./indexable.ts";

const person = (username: string, bio?: string) => ({ username, bio }) as never;
const page = (username: string, o: { tracks?: number; bio?: string; highlights?: number } = {}) =>
  ({
    person: person(username, o.bio),
    projects: [{ tracks: Array(o.tracks ?? 0).fill({}) }],
    highlights: Array(o.highlights ?? 0).fill({}),
  }) as never;

test("music pages need something to hear or read", () => {
  assert.equal(profileIsIndexable(page("taylor", { tracks: 1 })), true);
  assert.equal(profileIsIndexable(page("peter", { bio: "Singer, thirty years in cover bands." })), true);
  assert.equal(profileIsIndexable(page("peter", { highlights: 1 })), true);
  assert.equal(profileIsIndexable(page("peter")), false);
  assert.equal(profileIsIndexable(page("peter", { bio: "hi" })), false);
  assert.equal(profileIsIndexable(page("qatest1203", { tracks: 3 })), false);
  assert.equal(profileIsIndexable(page("appreview", { tracks: 3 })), false);
});

test("placeholder band names", () => {
  for (const n of ["TBC", "tbd", "Untitled", "New band", "TBC (working title)"]) assert.equal(isPlaceholderBandName(n), true, n);
  for (const n of ["Testament", "Ameroux", "The Untitled Project Band"]) assert.equal(isPlaceholderBandName(n), false, n);
});

test("band pages", () => {
  const band = (name: string, o: { tracks?: number; bio?: string; shows?: number; members?: string[] } = {}) =>
    ({
      name,
      bio: o.bio,
      members: (o.members ?? ["peter"]).map((username) => ({ username })),
      tracks: Array(o.tracks ?? 0).fill({}),
      shows: Array(o.shows ?? 0).fill({}),
    }) as never;
  assert.equal(bandIsIndexable(band("TBC")), false);
  assert.equal(bandIsIndexable(band("TBC", { tracks: 2 })), false);
  assert.equal(bandIsIndexable(band("Ameroux", { tracks: 2 })), true);
  assert.equal(bandIsIndexable(band("Ameroux", { shows: 1 })), true);
  assert.equal(bandIsIndexable(band("Ameroux")), false);
  assert.equal(bandIsIndexable(band("QA Band", { tracks: 1, members: ["qatest1203"] })), false);
});
