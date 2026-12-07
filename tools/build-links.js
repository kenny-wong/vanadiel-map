// Build tools/links.json from a LandSandBoat server tree:
//   links  pairs of areas joined by a zone line (walk from one into the other)
//   ships  boats and airships between two ports: [a, b, "boat" | "airship", [voyage area ids]]
//   exits  where you leave an area: { area: [[to, x, y, z, kind, ax?, az?], ...] } (kind "walk", "boat",
//          "airship", "maw"...; for a ship, its boarding door; ax, az: where a zone line lands you in the next area)
//
//   node tools/build-links.js [server folder]     (default: XIFO_SERVER, else ../xifo-server)
//
// Then run `npm run build:catalog`, and `python tools/extract_points.py` to put the exits on the area maps.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { linkPairs, pairRuns, parseTransport, parseZoneEnum, parseZonelineList } from "./links-build.js";
import { parseNpcsYaml } from "./quests-build.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const server = resolve(process.argv[2] || process.env.XIFO_SERVER || join(here, "../../xifo-server"));
const zonesDir = join(server, "data/zones");
if (!existsSync(zonesDir)) {
  console.error(`No data/zones in ${server}: pass the server folder.`);
  process.exit(1);
}
const read = (p) => readFileSync(p, "utf8");
const ids = parseZoneEnum(read(join(server, "scripts/enum/zone.codegen.lua")));
const edges = [];
const unknown = new Set();
const exits = {};
const runs = [];
const addExit = (zone, row) => {
  const list = (exits[zone] ||= []);
  const near = list.find((e) => e[0] === row[0] && Math.hypot(e[1] - row[1], e[3] - row[3]) < 3);
  if (!near) list.push(row);
};
const round = (v) => Math.round(v * 10) / 10;
for (const dir of readdirSync(zonesDir)) {
  const file = join(zonesDir, dir, "zone.yaml");
  if (!existsSync(file)) continue;
  const yaml = read(file);
  for (const zl of parseZonelineList(yaml)) {
    if (!(dir in ids)) unknown.add(dir);
    if (!(zl.to in ids)) unknown.add(zl.to);
    edges.push([ids[dir], ids[zl.to]]);
    if (zl.from && ids[dir] !== ids[zl.to] && ids[zl.to] != null) {
      addExit(ids[dir], [ids[zl.to], ...zl.from.map(round), "walk", ...(zl.at ? [round(zl.at[0]), round(zl.at[2])] : [])]);
    }
  }
  for (const r of parseTransport(yaml)) runs.push({ ...r, zone: ids[dir], dir });
}
const links = linkPairs(edges);

// ships: the port pairs, and their boarding doors' positions from npcs.yaml
const doorAt = (dir, door) => {
  const f = join(zonesDir, dir, "npcs.yaml");
  if (!door || !existsSync(f)) return null;
  return parseNpcsYaml(read(f)).find((n) => n.script === door || n.name === door)?.at || null;
};
const dirOf = Object.fromEntries(Object.entries(ids).map(([k, v]) => [v, k]));
const ships = [];
for (const p of pairRuns(runs)) {
  ships.push([p.a, p.b, p.kind, p.via.map((v) => ids[v]).filter((v) => v != null)]);
  const atA = doorAt(dirOf[p.a], p.doorA), atB = doorAt(dirOf[p.b], p.doorB);
  if (atA) addExit(p.a, [p.b, ...atA.map(round), p.kind]);
  if (atB) addExit(p.b, [p.a, ...atB.map(round), p.kind]);
}

// Cavernous Maws (present <-> past) from scripts/globals/maws.lua: [xi.zone.X] = { ..., dest = { x, y, z, r, zone } }
const maws = [];
const mawFile = join(server, "scripts/globals/maws.lua");
if (existsSync(mawFile)) {
  for (const m of read(mawFile).matchAll(/\[xi\.zone\.([A-Z0-9_]+)\]\s*=\s*\{[^\n]*dest\s*=\s*\{[^}]*,\s*(\d+)\s*\}/g)) {
    const a = ids[m[1].toLowerCase()], b = Number(m[2]);
    if (a == null || a === b) continue;
    if (!maws.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) maws.push([a, b, "maw", "Cavernous Maw", "過去への入口（Cavernous Maw）"]);
    const npcs = existsSync(join(zonesDir, dirOf[a], "npcs.yaml")) ? parseNpcsYaml(read(join(zonesDir, dirOf[a], "npcs.yaml"))) : [];
    for (const n of npcs.filter((x) => /^Cavernous_Maw/.test(x.script) && x.at)) addExit(a, [b, ...n.at.map(round), "maw"]);
  }
}
// the hand-written entrances' NPCs (waypoints, vortices) as exits too
for (const [a, b, kind, , , npcAt] of JSON.parse(read(join(here, "entrances.json"))).entrances) {
  for (const [zs, script] of Object.entries(npcAt || {})) {
    const z = Number(zs), other = z === a ? b : a;
    const at = doorAt(dirOf[z], script);
    if (at) addExit(z, [other, ...at.map(round), kind]);
  }
}

writeFileSync(join(here, "links.json"), JSON.stringify({
  _about: "From LandSandBoat data/zones/*/zone.yaml (made by tools/build-links.js). links: area id pairs joined by a zone line. ships: [a, b, kind, [voyage area ids]]. exits: {area: [[to, x, y, z, kind, ax?, az?]]}, where you step out (or board), and where a zone line lands you (x, z in the next area).",
  links,
  ships,
  maws,
  exits,
}, null, 0).replace(/\],\[/g, "],\n[") + "\n");
console.log(`${links.length} links, ${ships.length} ship / airship routes, ${maws.length} maws, exits in ${Object.keys(exits).length} areas`);
if (unknown.size) console.log("zone names not in the enum:", [...unknown].join(", "));
