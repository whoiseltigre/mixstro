import { test } from "node:test";
import assert from "node:assert/strict";
import { dropLookalikes, mergeHits, rankArtists } from "./artist-rank.ts";

const names = (xs: { name: string }[]) => xs.map((x) => x.name);

test("a famous artist beats an unknown exact name", () => {
  const ranked = rankArtists("radio", [
    { id: "radio", name: "Radio", fans: 900 },
    { id: "radiohead", name: "Radiohead", fans: 3_600_000 },
    { id: "plasma-radio", name: "Plasma Radio", fans: 20 },
  ]);
  assert.deepEqual(names(ranked).slice(0, 2), ["Radiohead", "Radio"]);
});

test("an exact name still wins when fame is close", () => {
  const ranked = rankArtists("metallica", [
    { id: "metallica6s", name: "metallica6s" },
    { id: "metallica", name: "Metallica", fans: 10_000_000 },
  ]);
  assert.equal(ranked[0].name, "Metallica");
});

test("a small local band still shows up", () => {
  const ranked = rankArtists("night owls", [{ id: "night-owls", name: "Night Owls" }]);
  assert.deepEqual(names(ranked), ["Night Owls"]);
});

test("merge keeps Apple's photo and adds Deezer's fans and missing names", () => {
  const merged = mergeHits([{ id: "beyond", name: "Beyond", image: "apple.jpg" }], [
    { id: "beyond", name: "Beyond", image: "deezer.jpg", fans: 50_000 },
    { id: "beyonce", name: "Beyoncé", image: "b.jpg", fans: 30_000_000 },
  ]);
  assert.deepEqual(merged, [
    { id: "beyond", name: "Beyond", image: "apple.jpg", fans: 50_000 },
    { id: "beyonce", name: "Beyoncé", image: "b.jpg", fans: 30_000_000 },
  ]);
  assert.equal(rankArtists("beyon", merged)[0].name, "Beyoncé");
});

test("look-alike uploads of a big artist's name are dropped", () => {
  const hits = [
    { id: "radiohead", name: "Radiohead", fans: 3_000_000 },
    { id: "radio-head", name: "Radio Head", fans: 40 },
    { id: "beccadaradioheadgirl", name: "BeccaDaRadioheadGirl" },
    { id: "radiohead-tribute", name: "Radiohead Tribute Orchestra", fans: 90_000 },
  ];
  assert.deepEqual(dropLookalikes("radiohead", hits).map((a) => a.id), ["radiohead", "radiohead-tribute"]);
  // No big exact match: nothing is dropped.
  assert.equal(dropLookalikes("radio head", hits.slice(1)).length, 3);
});
