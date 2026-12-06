import assert from "node:assert/strict";
import test from "node:test";

import { catalogLastPage, catalogPageAfterResponse } from "../src/modules/catalog/utils/list-pagination.ts";

test("catalog pagination handles empty sets and exact size boundaries", () => {
  assert.equal(catalogLastPage(0, 10), 1);
  assert.equal(catalogLastPage(10, 10), 1);
  assert.equal(catalogLastPage(11, 10), 2);
  assert.equal(catalogLastPage(10, 5), 2);
});

test("catalog page clamps after a removal but does not jump forward", () => {
  assert.equal(catalogPageAfterResponse(3, 20, 10), 2);
  assert.equal(catalogPageAfterResponse(2, 0, 10), 1);
  assert.equal(catalogPageAfterResponse(1, 99, 10), 1);
});
