import { test } from "node:test";
import assert from "node:assert/strict";
import { listen } from "./native.ts";

const flush = () => new Promise((r) => setTimeout(r, 0));

test("a plugin that returns the handle itself (the shape that crashed the apps)", async () => {
  let removed = 0;
  const target = { addListener: () => ({ remove: async () => void removed++ }) };
  const off = listen(target, "tabSelect", () => {});
  assert.doesNotThrow(off);
  await flush();
  assert.equal(removed, 1);
});

test("a plugin that returns a promise of the handle", async () => {
  let removed = 0;
  const target = { addListener: () => Promise.resolve({ remove: async () => void removed++ }) };
  const off = listen(target, "refresh", () => {});
  off();
  await flush();
  assert.equal(removed, 1);
});

test("odd shapes, throws and rejections never escape", async () => {
  for (const ret of [undefined, null, "callback-id", 42, {}, Promise.reject(new Error("no")), Promise.resolve(null)]) {
    const off = listen({ addListener: () => ret as never }, "x", () => {});
    assert.doesNotThrow(off);
  }
  const throwing = listen({ addListener: () => { throw new Error("boom"); } }, "x", () => {});
  assert.doesNotThrow(throwing);
  const badRemove = listen({ addListener: () => ({ remove: () => { throw new Error("gone"); } }) as never }, "x", () => {});
  assert.doesNotThrow(badRemove);
  assert.doesNotThrow(listen(null, "x", () => {}));
  await flush();
});

test("the callback still receives events", () => {
  let cb: ((d: { href?: string }) => void) | undefined;
  const target = { addListener: (_e: never, f: (d: { href?: string }) => void) => { cb = f; return { remove: async () => {} }; } };
  const got: string[] = [];
  listen<{ href?: string }>(target, "tabSelect", (d) => got.push(d.href ?? ""));
  cb?.({ href: "/messages" });
  assert.deepEqual(got, ["/messages"]);
});
