// Which areas connect to which: read from the server's zone lines (LandSandBoat data/zones/<zone>/zone.yaml).
// Pure functions, so they can be tested without the server tree.

// "    BATALLIA_DOWNS = 105," lines of scripts/enum/zone.codegen.lua -> { batallia_downs: 105 }
export function parseZoneEnum(lua) {
  const ids = {};
  for (const m of lua.matchAll(/^\s*([A-Z0-9_]+)\s*=\s*(\d+)\s*,/gm)) ids[m[1].toLowerCase()] = Number(m[2]);
  return ids;
}

// The zone names that a zone.yaml's zonelines: block leads to.
export function parseZonelines(yaml) {
  const out = new Set();
  let inBlock = false;
  for (const line of yaml.split(/\r?\n/)) {
    if (/^\S/.test(line)) inBlock = /^zonelines:/.test(line); // a new top-level key ends the block
    if (!inBlock) continue;
    const m = line.match(/^\s+to:\s*([a-z0-9_]+)/);
    if (m) out.add(m[1]);
  }
  return [...out];
}

// Undirected pairs [low id, high id], each once, sorted; no links from an area to itself.
export function linkPairs(edges) {
  const seen = new Set();
  const out = [];
  for (const [a, b] of edges) {
    if (a == null || b == null || a === b) continue;
    const p = a < b ? [a, b] : [b, a];
    const k = p.join("-");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}
