// Copies public/ into .deploy/ without game/ (Square Enix assets read from the local client),
// because `wrangler pages deploy` uploads every file in the folder and ignores .gitignore.
import { cpSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const from = join(root, "public");
const to = join(root, ".deploy");

const keep = (rel) => rel !== "game" && !rel.startsWith(`game${sep}`) && !rel.startsWith("game/");

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true, filter: (src) => keep(relative(from, src)) });
console.log(`Staged ${from} -> ${to} (without game/)`);
