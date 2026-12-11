import { test } from "node:test";
import assert from "node:assert/strict";
import { callbackNext, isReturnPath } from "./return-path.ts";

test("only a shared opening path is a return target", () => {
  assert.equal(isReturnPath("/o/42"), true);
  assert.equal(isReturnPath("/board/7"), true);
  for (const bad of ["//evil.com", "/o/42/../../x", "https://evil.com/o/1", "/o/", "/o/1?x=//evil", "/settings", "/o/abc", "/board/new", "/board/7/edit", "", null, undefined]) {
    assert.equal(isReturnPath(bad as string), false, String(bad));
  }
});

test("sign-in callback only returns to listed in-app pages", () => {
  assert.equal(callbackNext("/settings"), "/settings");
  assert.equal(callbackNext("/o/42"), "/o/42");
  for (const bad of ["/\\evil.com", "/\\/evil.com", "//evil.com", "/\t/evil.com", "/%5Cevil.com", "https://evil.com", "/settings/../x", "/settings?x=1", "", null, undefined]) {
    assert.equal(callbackNext(bad as string), null, String(bad));
  }
});
