import { test } from "node:test";
import assert from "node:assert/strict";
import { tidyPlace } from "./place.ts";

test("places read the same way however they were typed", () => {
  assert.equal(tidyPlace("Fullerton,CA"), "Fullerton, CA");
  assert.equal(tidyPlace("Austin, Tx"), "Austin, TX");
  assert.equal(tidyPlace(" Arendonk ,  Belgium "), "Arendonk, Belgium");
  assert.equal(tidyPlace("Kyle, Kyle-Buda"), "Kyle, Kyle-Buda");
  assert.equal(tidyPlace("Echo Park"), "Echo Park");
  assert.equal(tidyPlace("east austin, tx"), "East Austin, TX");
  assert.equal(tidyPlace("NASHVILLE"), "Nashville");
  assert.equal(tidyPlace("LA"), "LA");
});
