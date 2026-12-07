import { test } from "node:test";
import assert from "node:assert/strict";
import { bestPair, gateLinks, gateSpot, pairMid } from "../public/js/gates.js";

// two fitted areas side by side sharing game coordinates at the border, like East and West Ronfaure:
// world = (x + 1000, -z + 1000) in both
const fit = [1, 1000, -1, 1000];
const square = (x0) => [[[x0, 800], [x0 + 200, 800], [x0 + 200, 1200], [x0, 1200]]];
const west = { id: 1, fit, shape: square(800), at: [900, 1000], gates: [
  [2, 0, 100, "walk", 5, 100], // north line, lands you just over the border
  [2, 0, -100, "walk", 5, -100], // south line
] };
const east = { id: 2, fit, shape: square(1000), at: [1100, 1000], gates: [
  [1, 8, 100, "walk", -4, 100],
  [1, 8, -100, "walk", -4, -100],
] };
const walk = new Set(["walk"]);

test("a way out is placed exactly through the area's fit, else inside its outline by its extent", () => {
  assert.deepEqual(gateSpot(west, 0, 100), { at: [1000, 900], exact: true });
  const loose = { id: 3, shape: square(0), at: [100, 1000] };
  const s = gateSpot(loose, 50, 0, [0, -100, 100, 100]);
  assert.equal(s.exact, false);
  assert.deepEqual(s.at, [100, 1000]);
  assert.equal(gateSpot({ id: 4, at: [5, 5] }, 1, 1), null); // a marker without a fit: no spot of its own
});

test("each zone line is paired with the line back where it lands you, once per way", () => {
  const pairs = gateLinks(west, east, walk);
  assert.equal(pairs.length, 2);
  const north = pairs.find((p) => p.a.at[1] === 900);
  assert.deepEqual(north.a.at, [1000, 900]);
  assert.deepEqual(north.b.at, [1008, 900]); // the north line back, not the south one
  assert.ok(pairs.every((p) => p.a.exact && p.b.exact));
});

test("a dungeon shown as a marker is the far end of every way into it", () => {
  const dungeon = { id: 5, at: [1500, 500], gates: [[1, 3, 3, "walk"]] };
  const field = { ...west, gates: [[5, 0, 100, "walk", 3, 3], [5, 50, 150, "walk", 9, 9]] };
  const pairs = gateLinks(field, dungeon, walk);
  assert.equal(pairs.length, 2);
  assert.ok(pairs.every((p) => p.b.anchor && p.b.at === dungeon.at));
  assert.equal(gateLinks({ id: 6, at: [0, 0] }, { id: 7, at: [9, 9] }, walk), null); // no ways known: nothing to draw
});

test("ways without a landing place (ship doors) go to the nearest way back", () => {
  const a = { id: 1, fit, at: [0, 0], gates: [[2, 0, 0, "boat"]] };
  const b = { id: 2, fit: [1, 2000, -1, 1000], at: [0, 0], gates: [[1, 10, 10, "boat"], [1, 500, 500, "boat"]] };
  const pairs = gateLinks(a, b, new Set(["boat"]));
  assert.deepEqual(pairs[0].b.at, [2010, 990]);
  assert.equal(pairs.length, 2); // the far door too, from its own side
  assert.equal(gateLinks(a, b, walk), null); // kinds filter
});

test("a route crosses through the way nearest its straight line on", () => {
  const pairs = gateLinks(west, east, walk);
  const p = bestPair(pairs, [900, 1150], [1100, 1150]);
  assert.deepEqual(p.a.at, [1000, 1100]);
  assert.deepEqual(pairMid(p), [1004, 1100]);
  assert.equal(bestPair([], [0, 0], [1, 1]), null);
});
