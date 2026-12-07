// Build tools/links.json (which areas connect by zone lines) from a LandSandBoat server tree.
//
//   node tools/build-links.js [server folder]     (default: XIFO_SERVER, else ../xifo-server)
//
// Then run `npm run build:catalog` to put the links into public/data/zones.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { linkPairs, parseZoneEnum, parseZonelines } from "./links-build.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const server = resolve(process.argv[2] || process.env.XIFO_SERVER || join(here, "../../xifo-server"));
const zonesDir = join(server, "data/zones");
if (!existsSync(zonesDir)) {
  console.error(`No data/zones in ${server}: pass the server folder.`);
  process.exit(1);
}
const ids = parseZoneEnum(readFileSync(join(server, "scripts/enum/zone.codegen.lua"), "utf8"));
const edges = [];
const unknown = new Set();
for (const dir of readdirSync(zonesDir)) {
  const file = join(zonesDir, dir, "zone.yaml");
  if (!existsSync(file)) continue;
  for (const to of parseZonelines(readFileSync(file, "utf8"))) {
    if (!(dir in ids)) unknown.add(dir);
    if (!(to in ids)) unknown.add(to);
    edges.push([ids[dir], ids[to]]);
  }
}
const links = linkPairs(edges);
writeFileSync(join(here, "links.json"), JSON.stringify({
  _about: "Pairs of server zone ids joined by a zone line (walk from one into the other), from LandSandBoat data/zones/*/zone.yaml. Made by tools/build-links.js.",
  links,
}, null, 0).replace(/\],\[/g, "],\n[") + "\n");
console.log(`${links.length} links`);
if (unknown.size) console.log("zone names not in the enum:", [...unknown].join(", "));
