import { MapViewer } from "./viewer.js";
import { centreOn, fitView, formatHash, parseHash, screenToWorld, viewForBox } from "./view.js";
import {
  EXPANSIONS, EXP_BY_KEY, EXP_KEYS, KINDS, bbox, countByExpansion, filterZones, groupByExpansion,
  ringsToPath, timelineIndex, upTo,
} from "./catalog.js";

const SVGNS = "http://www.w3.org/2000/svg";
const SETTINGS_KEY = "vanadiel-map:settings:v1";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const state = {
  exps: new Set(EXP_KEYS),
  newOnly: false,
  selected: null,
  query: "",
};

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveSettings() {
  const s = {
    opacity: $("opacity").value,
    shapes: $("showShapes").checked,
    cities: $("showCities").checked,
    dungeons: $("showDungeons").checked,
    other: $("showOther").checked,
    panel: $("panelToggle").getAttribute("aria-expanded") === "true",
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // storage blocked: settings just won't persist
  }
}

function markerGroup(z) {
  if (z.kind === "city") return "city";
  if (z.kind === "dungeon") return "dungeon";
  return "other";
}

async function main() {
  const [info, data] = await Promise.all([
    fetch("tiles/info.json").then((r) => r.json()),
    fetch("data/zones.json").then((r) => r.json()),
  ]);
  const zones = data.zones.filter((z) => EXP_BY_KEY[z.exp]);
  const byId = new Map(zones.map((z) => [z.id, z]));
  const children = new Map();
  for (const z of zones) {
    if (z.parent == null) continue;
    if (!children.has(z.parent)) children.set(z.parent, []);
    children.get(z.parent).push(z);
  }

  const mapEl = $("map");
  let hashTimer = 0;
  const viewer = new MapViewer(mapEl, info, {
    onView: (v) => {
      drawMinimap();
      clearTimeout(hashTimer);
      hashTimer = setTimeout(writeHash, 300);
    },
  });

  // ---- shapes and markers ----
  const els = new Map(); // id -> [elements]
  const frag = document.createDocumentFragment();
  for (const z of zones) {
    const list = [];
    if (z.shape) {
      const p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", ringsToPath(z.shape));
      p.setAttribute("class", "zone");
      p.dataset.id = z.id;
      p.dataset.exp = z.exp;
      viewer.svg.append(p);
      list.push(p);
    }
    if (!z.shape && z.at) {
      const m = document.createElement("button");
      m.type = "button";
      m.className = `marker k-${markerGroup(z)}${z.near ? " near" : ""}`;
      m.dataset.id = z.id;
      m.style.left = `${z.at[0]}px`;
      m.style.top = `${z.at[1]}px`;
      m.dataset.exp = z.exp;
      m.setAttribute("aria-label", z.name);
      frag.append(m);
      list.push(m);
    }
    els.set(z.id, list);
  }
  viewer.markers.append(frag);

  // ---- expansion chips ----
  const counts = countByExpansion(zones);
  const chips = new Map();
  for (const e of EXPANSIONS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.exp = e.key;
    b.title = `${e.name} (${e.year}): ${counts[e.key]} areas`;
    b.innerHTML = `<span class="sw"></span><span class="nm">${esc(e.short)}</span><span class="yr">${e.year}</span><span class="ct">${counts[e.key]}</span>`;
    b.addEventListener("click", () => {
      if (state.exps.has(e.key)) state.exps.delete(e.key);
      else state.exps.add(e.key);
      applyFilters();
    });
    chips.set(e.key, b);
    $("exps").append(b);
  }

  // ---- filters ----
  function applyFilters() {
    const tl = timelineIndex(state.exps);
    if (tl >= 0) $("timeline").value = String(tl);
    const step = tl >= 0 ? EXP_KEYS[tl] : null;
    const e = step ? EXP_BY_KEY[step] : null;
    $("tlOut").textContent = e ? `${e.name} (${e.year})` : "custom choice";
    mapEl.classList.toggle("custom-tl", tl < 0);
    for (const [k, b] of chips) {
      b.setAttribute("aria-pressed", String(state.exps.has(k)));
      b.classList.toggle("is-new", state.newOnly && k === step);
    }
    for (const z of zones) {
      const on = state.exps.has(z.exp);
      const old = state.newOnly && step != null && z.exp !== step;
      for (const el of els.get(z.id)) {
        el.classList.toggle("off", !on);
        el.classList.toggle("old", on && old);
      }
    }
    renderList();
    drawMinimap();
    writeHash();
  }

  $("timeline").addEventListener("input", (ev) => {
    state.exps = upTo(Number(ev.target.value));
    applyFilters();
  });
  $("newOnly").addEventListener("change", (ev) => {
    state.newOnly = ev.target.checked;
    applyFilters();
  });
  $("allBtn").addEventListener("click", () => {
    state.exps = new Set(EXP_KEYS);
    applyFilters();
  });
  $("noneBtn").addEventListener("click", () => {
    state.exps = new Set();
    applyFilters();
  });

  const layerToggles = { showShapes: "hide-shapes", showCities: "hide-city", showDungeons: "hide-dungeon", showOther: "hide-other" };
  for (const [id, cls] of Object.entries(layerToggles)) {
    $(id).addEventListener("change", (ev) => {
      mapEl.classList.toggle(cls, !ev.target.checked);
      saveSettings();
    });
  }
  $("opacity").addEventListener("input", (ev) => {
    mapEl.style.setProperty("--fill", ev.target.value);
    saveSettings();
  });
  $("panelToggle").addEventListener("click", () => {
    const open = $("panelToggle").getAttribute("aria-expanded") !== "true";
    setPanel(open);
    saveSettings();
  });
  function setPanel(open) {
    $("panelToggle").setAttribute("aria-expanded", String(open));
    $("panel").classList.toggle("collapsed", !open);
  }

  // ---- tooltip ----
  const tip = $("tip");
  const zoneOf = (target) => {
    const el = target?.closest?.("[data-id]");
    return el && mapEl.contains(el) ? byId.get(Number(el.dataset.id)) : null;
  };
  mapEl.addEventListener("pointermove", (ev) => {
    if (viewer.pointers.size) {
      tip.hidden = true;
      return;
    }
    const z = zoneOf(ev.target);
    if (!z || ev.target.classList.contains("off")) {
      tip.hidden = true;
      return;
    }
    const e = EXP_BY_KEY[z.exp];
    tip.innerHTML = `<b>${esc(z.name)}</b><span class="tip-exp" data-exp="${e.key}">${esc(e.short)}</span>${z.kind !== "field" ? `<span class="tip-kind">${esc(KINDS[z.kind] || z.kind)}</span>` : ""}`;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    const x = Math.min(window.innerWidth - r.width - 8, ev.clientX + 14);
    const y = ev.clientY + 18 + r.height > window.innerHeight ? ev.clientY - r.height - 10 : ev.clientY + 18;
    tip.style.transform = `translate(${x}px, ${y}px)`;
  });
  mapEl.addEventListener("pointerleave", () => (tip.hidden = true));
  mapEl.addEventListener("click", (ev) => {
    if (viewer.wasDrag()) return;
    const z = zoneOf(ev.target);
    if (z && !ev.target.classList.contains("off")) select(z.id, { fly: false });
    else if (!z) select(null);
  });

  // ---- selection and the info panel ----
  function select(id, { fly = true } = {}) {
    if (state.selected != null) for (const el of els.get(state.selected) || []) el.classList.remove("sel");
    state.selected = id;
    const z = id != null ? byId.get(id) : null;
    if (!z) {
      $("info").hidden = true;
      writeHash();
      return;
    }
    for (const el of els.get(id) || []) el.classList.add("sel");
    if (!state.exps.has(z.exp)) {
      state.exps.add(z.exp);
      applyFilters();
    }
    renderInfo(z);
    if (fly) flyToZone(z);
    writeHash();
  }

  function flyToZone(z) {
    const scr = viewer.screen;
    if (z.shape) viewer.flyTo(viewForBox(bbox(z.shape), scr, 0.6, 0.6));
    else if (z.at) viewer.flyTo(centreOn(z.at[0], z.at[1], Math.max(viewer.view.s, 0.45), scr));
  }

  const link = (z) =>
    `<button class="link-btn goto" data-goto="${z.id}" data-exp="${z.exp}"><span class="sw"></span>${esc(z.name)}</button>`;

  function renderInfo(z) {
    const e = EXP_BY_KEY[z.exp];
    const parent = z.parent != null ? byId.get(z.parent) : null;
    const besideOf = z.besideOf != null ? byId.get(z.besideOf) : null;
    const kids = (children.get(z.id) || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    let where;
    if (z.shape) where = "Drawn on the map (coloured area).";
    else if (z.near && (parent || besideOf)) where = `Not drawn on the map; marked beside ${esc((parent || besideOf).name)}.`;
    else if (z.at) where = "Marked where it appears on the map.";
    else where = "Not on the map.";
    $("infoBody").innerHTML = `
      <h2>${esc(z.name)}</h2>
      <p class="badge" data-exp="${e.key}"><span class="sw"></span>${esc(e.name)} &middot; ${e.year}</p>
      <dl>
        <dt>Type</dt><dd>${esc(KINDS[z.kind] || z.kind)}</dd>
        ${z.region ? `<dt>Region</dt><dd>${esc(z.region)}</dd>` : ""}
        ${z.released ? `<dt>Added</dt><dd>${esc(z.released)}</dd>` : ""}
        <dt>On this map</dt><dd>${where}</dd>
      </dl>
      ${z.note ? `<p class="note">${esc(z.note)}</p>` : ""}
      ${parent ? `<h3>Found in</h3><p>${link(parent)}</p>` : ""}
      ${!parent && besideOf ? `<h3>Shown beside</h3><p>${link(besideOf)}</p>` : ""}
      ${kids.length ? `<h3>Reached from here (${kids.length})</h3><div class="kids">${kids.map(link).join("")}</div>` : ""}
      <p class="actions"><button class="btn" id="zoomTo">Zoom to it</button></p>`;
    $("info").hidden = false;
    $("zoomTo").addEventListener("click", () => flyToZone(z));
  }

  document.addEventListener("click", (ev) => {
    const g = ev.target.closest?.("[data-goto]");
    if (!g) return;
    select(Number(g.dataset.goto));
    $("results").hidden = true;
  });
  $("infoClose").addEventListener("click", () => select(null));

  // ---- search ----
  const search = $("search"), results = $("results");
  let active = 0;
  function renderResults() {
    const q = search.value.trim();
    state.query = q;
    renderList();
    if (!q) {
      results.hidden = true;
      return;
    }
    const found = filterZones(zones, { query: q }).slice(0, 12);
    active = Math.min(active, Math.max(0, found.length - 1));
    results.innerHTML = found.length
      ? found.map((z, i) => {
        const e = EXP_BY_KEY[z.exp];
        return `<li role="option" aria-selected="${i === active}" data-goto="${z.id}" data-exp="${e.key}"><span class="sw"></span><span class="nm">${esc(z.name)}</span><span class="meta">${esc(e.short)} &middot; ${esc(KINDS[z.kind] || z.kind)}</span></li>`;
      }).join("")
      : `<li class="none">No area called "${esc(q)}"</li>`;
    results.hidden = false;
  }
  search.addEventListener("input", () => {
    active = 0;
    renderResults();
  });
  search.addEventListener("keydown", (ev) => {
    const items = [...results.querySelectorAll("[data-goto]")];
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!items.length) return;
      active = (active + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
    } else if (ev.key === "Enter" && items[active]) {
      select(Number(items[active].dataset.goto));
      results.hidden = true;
    } else if (ev.key === "Escape") {
      search.value = "";
      renderResults();
      mapEl.focus();
    }
  });
  search.addEventListener("focus", () => search.value && renderResults());
  document.addEventListener("pointerdown", (ev) => {
    if (!ev.target.closest(".search")) results.hidden = true;
  });

  // ---- the list of all areas ----
  function renderList() {
    const list = filterZones(zones, { exps: state.exps, query: state.query });
    $("listCount").textContent = String(list.length);
    if (!$("listBox").open) return;
    const groups = groupByExpansion(list);
    let html = "";
    for (const [k, zs] of groups) {
      if (!zs.length) continue;
      const e = EXP_BY_KEY[k];
      if (!state.query) zs.sort((a, b) => a.name.localeCompare(b.name));
      html += `<h3 data-exp="${e.key}"><span class="sw"></span>${esc(e.name)} <span class="count">${zs.length}</span></h3><ul>`;
      html += zs.map((z) => `<li><button class="link-btn" data-goto="${z.id}">${esc(z.name)}</button><span class="kind">${z.kind === "field" ? "" : esc(KINDS[z.kind] || "")}</span></li>`).join("");
      html += "</ul>";
    }
    $("list").innerHTML = html || `<p class="empty">No areas match.</p>`;
  }
  $("listBox").addEventListener("toggle", renderList);

  // ---- minimap ----
  const mini = $("minimap"), mctx = mini.getContext("2d");
  const overview = new Image();
  overview.src = `tiles/overview.${info.format}`;
  overview.onload = () => drawMinimap();
  function drawMinimap() {
    if (!mini.clientWidth) return; // hidden on phones
    const W = mini.width, H = mini.height, k = W / info.width;
    mctx.clearRect(0, 0, W, H);
    if (overview.complete && overview.naturalWidth) mctx.drawImage(overview, 0, 0, W, H);
    mctx.globalAlpha = 0.55;
    for (const z of zones) {
      if (!z.shape || !state.exps.has(z.exp)) continue;
      mctx.fillStyle = EXP_BY_KEY[z.exp].color;
      mctx.beginPath();
      for (const ring of z.shape) ring.forEach(([x, y], i) => (i ? mctx.lineTo(x * k, y * k) : mctx.moveTo(x * k, y * k)));
      mctx.fill();
    }
    mctx.globalAlpha = 1;
    const v = viewer.view, scr = viewer.screen;
    const a = screenToWorld(v, 0, 0), b = screenToWorld(v, scr.w, scr.h);
    mctx.strokeStyle = "#fff";
    mctx.lineWidth = 2;
    mctx.strokeRect(a.x * k, a.y * k, (b.x - a.x) * k, (b.y - a.y) * k);
    mctx.strokeStyle = "rgba(0,0,0,.6)";
    mctx.lineWidth = 1;
    mctx.strokeRect(a.x * k - 1.5, a.y * k - 1.5, (b.x - a.x) * k + 3, (b.y - a.y) * k + 3);
  }
  let miniDrag = false;
  const miniJump = (ev) => {
    const r = mini.getBoundingClientRect();
    const wx = ((ev.clientX - r.left) / r.width) * info.width, wy = ((ev.clientY - r.top) / r.height) * info.height;
    viewer.setView(centreOn(wx, wy, viewer.view.s, viewer.screen));
  };
  mini.addEventListener("pointerdown", (ev) => {
    miniDrag = true;
    mini.setPointerCapture(ev.pointerId);
    miniJump(ev);
  });
  mini.addEventListener("pointermove", (ev) => miniDrag && miniJump(ev));
  mini.addEventListener("pointerup", () => (miniDrag = false));

  // ---- zoom buttons and keys ----
  $("zoomIn").addEventListener("click", () => viewer.zoomBy(1.6));
  $("zoomOut").addEventListener("click", () => viewer.zoomBy(1 / 1.6));
  $("zoomFit").addEventListener("click", () => viewer.flyTo(homeView()));
  viewer.onHome = () => viewer.flyTo(homeView());
  document.addEventListener("keydown", (ev) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if (ev.key === "/" && !typing) {
      ev.preventDefault();
      search.focus();
      search.select();
    } else if (ev.key === "Escape" && !typing) {
      select(null);
    }
  });

  // The whole world, fitted into the space the open panel leaves free.
  function homeView() {
    const scr = viewer.screen;
    const panel = $("panel").getBoundingClientRect();
    const left = scr.w > 720 && !$("panel").classList.contains("collapsed") ? panel.right : 0;
    const v = fitView(viewer.world, { w: scr.w - left, h: scr.h }, 0.98);
    return { ...v, x: v.x + left };
  }

  // ---- address bar ----
  function writeHash() {
    const v = viewer.view, scr = viewer.screen;
    const c = screenToWorld(v, scr.w / 2, scr.h / 2);
    const all = state.exps.size === EXP_KEYS.length;
    const h = formatHash({ cx: c.x, cy: c.y, s: v.s, area: state.selected, exps: all ? null : EXP_KEYS.filter((k) => state.exps.has(k)) });
    if (h !== location.hash) history.replaceState(null, "", h);
  }

  // ---- start ----
  const saved = loadSettings();
  if (saved.opacity) $("opacity").value = saved.opacity;
  mapEl.style.setProperty("--fill", $("opacity").value);
  for (const [id, key] of [["showShapes", "shapes"], ["showCities", "cities"], ["showDungeons", "dungeons"], ["showOther", "other"]]) {
    if (typeof saved[key] === "boolean") $(id).checked = saved[key];
    mapEl.classList.toggle(layerToggles[id], !$(id).checked);
  }
  setPanel(saved.panel ?? window.innerWidth > 720);

  const h = parseHash(location.hash);
  if (h.exps) state.exps = new Set(h.exps.filter((k) => EXP_BY_KEY[k]));
  applyFilters();
  if (h.s) viewer.setView(centreOn(h.cx, h.cy, h.s, viewer.screen));
  else viewer.setView(homeView(), { silent: true });
  if (h.area != null && byId.has(h.area)) select(h.area, { fly: !h.s });
  drawMinimap();
}

main().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<p class="noscript">The map could not load: ${esc(err.message)}</p>`);
});
