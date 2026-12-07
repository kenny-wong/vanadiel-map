// Where the ways between two areas actually are on the world map (each zone line, ship door, maw...), free of the DOM.
// zone.gates = [[to, x, z, kind]] in game coordinates (zones.json, from the server's zone lines).
import { bbox } from "./catalog.js";
import { fitPoint, placeOnShape } from "./mobs.js";

const MERGE = 6; // spots closer than this (base-map px) are one gate

// One way out on the world map: { at, exact } (exact when the area's drawing is fitted to the game), else null.
// ext: the area's extent in game coordinates (game/mobs.json), for drawn areas without a fit.
export function gateSpot(zone, x, z, ext) {
  const f = fitPoint(zone?.fit, x, z);
  if (f) return { at: f, exact: true };
  if (zone?.shape) {
    const p = placeOnShape(ext, bbox(zone.shape), zone.shape, zone.at, x, z);
    if (p) return { at: p, exact: false };
  }
  return null;
}

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const nearest = (list, p) => list.reduce((best, s) => (!best || dist(s.at, p) < dist(best.at, p) ? s : best), null);
const SAME_LINE = 40; // game units: a line back that starts this close to where a line lands you is its other end

// The ways from one area to another of the given kinds (a Set, or null for any): [{ from: spot, land: [x, z] | null }],
// spot from gateSpot (null when the area can't place it), land = where a zone line lands you in the next area.
export function gateLines(zone, to, kinds, ext) {
  const out = [];
  for (const [t, x, z, kind, ax, az] of zone?.gates || []) {
    if (t !== to || (kinds && !kinds.has(kind))) continue;
    out.push({ x, z, from: gateSpot(zone, x, z, ext), land: ax != null && az != null ? [ax, az] : null });
  }
  return out;
}

// The actual ways between areas za and zb: [{ a, b }] with a spot in za and its other end in zb ({ at, exact,
// anchor? }), one per way (a zone line and the line back count once), or null when there is none to draw.
// Each zone line goes from where it is to where it lands you; without a landing place (ship doors, maws) it goes to
// the nearest way back. An area shown as a marker without a fit stands in as its marker.
export function gateLinks(za, zb, kinds, extOf = () => null) {
  const ends = (zone, lines) => lines.map((l) => l.from || (!zone.shape && zone.at ? { at: zone.at, exact: false, anchor: true } : null));
  const LA = gateLines(za, zb.id, kinds, extOf(za.id)), LB = gateLines(zb, za.id, kinds, extOf(zb.id));
  if (!LA.length && !LB.length) return null;
  const EA = ends(za, LA), EB = ends(zb, LB);
  const anchorA = !za.shape && za.at ? { at: za.at, exact: false, anchor: true } : null;
  const anchorB = !zb.shape && zb.at ? { at: zb.at, exact: false, anchor: true } : null;
  const pairs = [];
  const usedB = new Set();
  // the far end of a line from one side: where it lands (placed in the other area), else the nearest way back there
  const farEnd = (line, start, other, otherLines, otherEnds, otherExt, anchor, used) => {
    if (line.land) {
      let best = -1, bd = SAME_LINE;
      otherLines.forEach((o, i) => {
        const d = Math.hypot(o.x - line.land[0], o.z - line.land[1]);
        if (d < bd && otherEnds[i]) {
          bd = d;
          best = i;
        }
      });
      if (best >= 0) {
        used?.add(best);
        return otherEnds[best];
      }
      const s = gateSpot(other, line.land[0], line.land[1], otherExt);
      if (s) return s;
    }
    const placed = otherEnds.filter(Boolean);
    if (placed.length) {
      const n = nearest(placed, start.at);
      used?.add(otherEnds.indexOf(n));
      return n;
    }
    return anchor;
  };
  LA.forEach((line, i) => {
    const a = EA[i];
    if (!a) return;
    const b = farEnd(line, a, zb, LB, EB, extOf(zb.id), anchorB, usedB);
    if (b) pairs.push({ a, b });
  });
  LB.forEach((line, i) => {
    const b = EB[i];
    if (!b || usedB.has(i)) return;
    const a = farEnd(line, b, za, LA, EA, extOf(za.id), anchorA, null);
    if (a) pairs.push({ a, b });
  });
  // the same way seen from both sides once
  const out = [];
  for (const p of pairs) {
    if (!out.some((o) => dist(o.a.at, p.a.at) < MERGE && dist(o.b.at, p.b.at) < MERGE)) out.push(p);
  }
  return out.length ? out : null;
}

// Ways that follow a line drawn on the base map (data/roads.json, tools/make_roads.py): rows [ax, ay, bx, by, [x, y,
// x, y, ...]] hold a pair's two ends as gateLinks places them and the drawn line. A matching pair gets `road`
// ([[x, y], ...] from its a end to its b end) and its ends moved to the line's ends, where the areas are really left.
export function applyRoads(pairs, rows, tol = 0.6) {
  if (!pairs || !rows?.length) return pairs;
  const near = (p, x, y) => Math.abs(p[0] - x) <= tol && Math.abs(p[1] - y) <= tol;
  return pairs.map((p) => {
    const row = rows.find(([ax, ay, bx, by]) => near(p.a.at, ax, ay) && near(p.b.at, bx, by));
    const flat = row?.[4];
    if (!flat || flat.length < 4) return p;
    const road = [];
    for (let i = 0; i + 1 < flat.length; i += 2) road.push([flat[i], flat[i + 1]]);
    return { a: { ...p.a, at: road[0], exact: true }, b: { ...p.b, at: road[road.length - 1], exact: true }, road };
  });
}

// The middle of a pair (where a route crosses from one area into the next).
export const pairMid = ({ a, b }) => [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2];

// The pair a route from `from` to `to` (points) is best taken through: the one that adds the least way.
export function bestPair(pairs, from, to) {
  let best = null, cost = Infinity;
  for (const p of pairs || []) {
    const m = pairMid(p);
    const c = dist(from, m) + dist(m, to);
    if (c < cost) {
      cost = c;
      best = p;
    }
  }
  return best;
}
