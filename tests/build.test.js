import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCatalog, ringPositions } from "../tools/catalog-build.js";

test("ringPositions gives distinct spots around the anchor", () => {
  const pos = ringPositions([1000, 1000], 20);
  assert.equal(pos.length, 20);
  assert.equal(new Set(pos.map((p) => p.join(","))).size, 20);
  for (const [x, y] of pos) {
    const d = Math.hypot(x - 1000, y - 1000);
    assert.ok(d >= 40 && d < 200);
  }
});

test("buildCatalog places areas from shapes, points and parents", () => {
  const areas = [
    { id: 10, name: "Field A", expansion: "original", kind: "field" },
    { id: 11, name: "Cave B", expansion: "original", kind: "dungeon", parent: "Field A" },
    { id: 12, name: "Arena C", expansion: "zilart", kind: "battlefield", parent: 11 },
    { id: 13, name: "Town D", expansion: "original", kind: "city" },
    { id: 14, name: "Lost E", expansion: "tvr", kind: "other" },
  ];
  const places = { points: { 13: [500, 600] } };
  const shapes = { width: 2000, height: 1000, shapes: { 10: [[[0, 0], [100, 0], [100, 100], [0, 100]]] } };
  const out = buildCatalog(areas, places, shapes);
  const z = Object.fromEntries(out.zones.map((a) => [a.id, a]));
  assert.deepEqual(z[10].at, [50, 50]);
  assert.equal(z[11].parent, 10);
  assert.equal(z[12].parent, 11);
  assert.ok(z[11].near && z[12].near);
  assert.notDeepEqual(z[11].at, z[12].at); // both hang off Field A, spread apart
  assert.deepEqual(z[13].at, [500, 600]);
  assert.equal(z[14].at, undefined);
  assert.equal(out.width, 2000);
});
