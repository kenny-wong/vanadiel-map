// Build public/data/zones.json from tools/areas.json, tools/places.json,
// public/data/zone-shapes.json (made by tools/make_zones.py) and tools/links.json (tools/build-links.js).
//
//   node tools/build-catalog.js
import { readFileSync, writeFileSync } from "node:fs";
import { buildCatalog } from "./catalog-build.js";

const root = new URL("../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));

const areas = read("tools/areas.json").filter((a) => !a.skip);
const out = buildCatalog(areas, read("tools/places.json"), read("public/data/zone-shapes.json"), read("tools/links.json").links);
writeFileSync(new URL("public/data/zones.json", root), JSON.stringify(out));

const counts = {};
for (const z of out.zones) counts[z.exp] = (counts[z.exp] || 0) + 1;
const unplaced = out.zones.filter((z) => !z.at).map((z) => z.name);
console.log(`${out.zones.length} areas, ${out.links.length} links`, counts);
if (unplaced.length) console.log(`not on the map (${unplaced.length}):`, unplaced.join(", "));
