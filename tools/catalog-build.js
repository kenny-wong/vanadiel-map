// Merge the area list, the hand-placed points and the traced shapes into one catalogue.
import { centroid } from "../public/js/catalog.js";

// Spread n markers around an anchor so they don't sit on one another.
export function ringPositions(anchor, n, first = 46, step = 30) {
  const out = [];
  let ring = 0, placed = 0;
  while (placed < n) {
    const r = first + ring * step;
    const slots = Math.max(6, Math.floor((2 * Math.PI * r) / 34));
    const take = Math.min(slots, n - placed);
    for (let i = 0; i < take; i++) {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / slots + ring * 0.4;
      out.push([Math.round(anchor[0] + r * Math.cos(a)), Math.round(anchor[1] + r * Math.sin(a))]);
    }
    placed += take;
    ring++;
  }
  return out;
}

export function buildCatalog(areas, places, shapesFile, links = [], { ships = [], entrances = [] } = {}) {
  const shapes = shapesFile.shapes || {};
  const byId = new Map(areas.map((a) => [String(a.id), a]));
  const byName = new Map(areas.map((a) => [a.name.toLowerCase(), a]));
  const zones = [];
  const anchorOf = new Map();
  for (const a of areas) {
    const id = String(a.id);
    const z = {
      id: a.id,
      name: a.name,
      exp: a.expansion,
      kind: a.kind,
      region: a.region || null,
      released: a.released || null,
      note: a.note || null,
    };
    if (a.aka && a.aka.length) z.aka = a.aka;
    const find = (ref) => byId.get(String(ref)) || byName.get(String(ref).toLowerCase());
    if (a.parent) {
      const p = find(a.parent);
      if (p && p.id !== a.id) z.parent = p.id;
    }
    if (a.near) {
      const n = find(a.near); // placed beside this zone, without being part of it
      if (n && n.id !== a.id) z.besideOf = n.id;
    }
    if (shapes[id]) {
      z.shape = shapes[id];
      const c = centroid(z.shape);
      z.at = [Math.round(c.x), Math.round(c.y)];
    }
    if (places.points && places.points[id]) z.at = places.points[id];
    if (z.at) anchorOf.set(a.id, z.at);
    zones.push(z);
  }
  // areas with no place of their own go around their parent (following chains of parents)
  const anchor = (z, seen = new Set()) => {
    if (anchorOf.has(z.id)) return anchorOf.get(z.id);
    const up = z.parent ?? z.besideOf;
    if (up == null || seen.has(z.id)) return null;
    seen.add(z.id);
    const p = zones.find((o) => o.id === up);
    return p ? anchor(p, seen) : null;
  };
  const groups = new Map();
  for (const z of zones) {
    if (z.at) continue;
    const at = anchor(z);
    if (!at) continue;
    const key = at.join(",");
    if (!groups.has(key)) groups.set(key, { at, list: [] });
    groups.get(key).list.push(z);
  }
  for (const { at, list } of groups.values()) {
    list.sort((a, b) => a.id - b.id);
    const pos = ringPositions(at, list.length);
    list.forEach((z, i) => {
      z.at = pos[i];
      z.near = true; // placed beside its parent, not at a mapped spot
    });
  }
  zones.sort((a, b) => a.id - b.id);
  // zone-line links between two areas that are both in the catalogue
  const ids = new Set(zones.map((z) => z.id));
  const kept = links.filter(([a, b]) => a !== b && ids.has(a) && ids.has(b));
  // boats and airships between two ports (with the voyage areas between), and hand-written entrances
  const both = ([a, b]) => ids.has(a) && ids.has(b) && a !== b;
  return {
    width: shapesFile.width,
    height: shapesFile.height,
    zones,
    links: kept,
    ships: ships.filter(both).map(([a, b, kind, via]) => [a, b, kind, (via || []).filter((v) => ids.has(v))]),
    entrances: entrances.filter(both),
  };
}
