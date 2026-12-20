import { test } from "node:test";
import assert from "node:assert/strict";
import { aboutPrompt, cleanPrompts } from "./prompts.ts";

test("cleanPrompts keeps up to three well-formed, distinct answers", () => {
  const raw = [
    { q: " My dream lineup ", a: "  Bonham,   Jaco, Hendrix " },
    { q: "My dream lineup", a: "duplicate question" },
    { q: "", a: "no question" },
    { q: "Worst gig I survived", a: "" },
    "nonsense",
    { q: "A band everyone should hear", a: "Khruangbin" },
    { q: "The first song I ever learned", a: "Smoke on the Water" },
    { q: "My guilty-pleasure cover", a: "one too many" },
  ];
  assert.deepEqual(cleanPrompts(raw), [
    { q: "My dream lineup", a: "Bonham, Jaco, Hendrix" },
    { q: "A band everyone should hear", a: "Khruangbin" },
    { q: "The first song I ever learned", a: "Smoke on the Water" },
  ]);
  assert.deepEqual(cleanPrompts(null), []);
  assert.equal(cleanPrompts([{ q: "x", a: "y".repeat(500) }])[0].a.length, 160);
});

test("aboutPrompt quotes the question and answer within 200 characters", () => {
  assert.equal(aboutPrompt({ q: "My dream lineup", a: "Bonham" }), "My dream lineup: Bonham");
  assert.equal(aboutPrompt({ q: "q".repeat(80), a: "a".repeat(160) }).length, 200);
});
