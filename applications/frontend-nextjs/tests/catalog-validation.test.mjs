import assert from "node:assert/strict";
import test from "node:test";

import { isCatalogImage, isPrice, isSku, maxImages } from "../src/modules/catalog/utils/validation.ts";

test("catalog prices preserve exact decimal input without numeric conversion", () => {
  for (const value of ["0", "0.01", "12.1", "9007199254740993.01", "99999999999999999.99"]) {
    assert.equal(isPrice(value), true, value);
  }
  for (const value of ["", "-1", "01.00", ".1", "1.", "1,25", "1.234", "1e2", "100000000000000000.00"]) {
    assert.equal(isPrice(value), false, value);
  }
});

test("catalog SKU allows portable identifier characters and lengths", () => {
  for (const value of ["a", "12-foo.BAR_baz", "x".repeat(100)]) assert.equal(isSku(value), true);
  for (const value of ["", "-1", "a/b", "a b", "á", "x".repeat(101)]) assert.equal(isSku(value), false);
});

test("catalog image validation handles exact maximum, empty file and unsupported MIME", () => {
  const maxBytes = 5 * 1024 * 1024;
  assert.equal(maxImages, 5);
  for (const type of ["image/png", "image/jpeg", "image/webp"]) {
    assert.equal(isCatalogImage({ type, size: maxBytes }), true);
  }
  assert.equal(isCatalogImage({ type: "image/png", size: 0 }), false);
  assert.equal(isCatalogImage({ type: "image/png", size: maxBytes + 1 }), false);
  assert.equal(isCatalogImage({ type: "image/svg+xml", size: 1 }), false);
});
