import { MapViewer } from "./viewer.js";
import { centreOn, fitView, formatHash, parseHash, screenToWorld, viewForBox } from "./view.js";
import {
  EXPANSIONS, EXP_BY_KEY, EXP_KEYS, bbox, countByExpansion, filterZones, groupByExpansion,
  ringsToPath, timelineIndex, upTo,
} from "./catalog.js";
import { areaName, expName, kindName, pickLang, regionName, t } from "./i18n.js";

const SVGNS = "http://www.w3.org/2000/svg";
const SETTINGS_KEY = "vanadiel-map:settings:v1";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const state = {
  exps: new Set(EXP_KEYS),
  newOnly: false,
  selected: null,
  query: "",
  lang: "en",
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
    lang: state.lang,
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
  // game/ is made on this PC from the FFXI client (tools/extract_game.py); the page works without it
  const [info, data, names, gameMaps] = await Promise.all([
    getJson("tiles/info.json"),
    getJson("data/zones.json"),
    getJson("game/names.json"),
    getJson("game/maps.json"),
  ]);
  const logos = new Set(names?.logos || []);
  const zones = data.zones.filter((z) => EXP_BY_KEY[z.exp]);
  for (const z of zones) z.en = z.name;
  const byId = new Map(zones.map((z) => [z.id, z]));
  const children = new Map();
  for (const z of zones) {
    if (z.parent == null) continue;
    if (!children.has(z.parent)) children.set(z.parent, []);
    children.get(z.parent).push(z);
  }
  const L = () => state.lang;
  const tr = (key, vars) => t(key, state.lang, vars);
  const nameOf = (z) => areaName(z, names, state.lang);
  const byName = (a, b) => nameOf(a).localeCompare(nameOf(b), state.lang);

  const mapEl = $("map");
  let hashTimer = 0;
  const viewer = new MapViewer(mapEl, info, {
    onView: () => {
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
      frag.append(m);
      list.push(m);
    }
    els.set(z.id, list);
  }
  viewer.markers.append(frag);

  // An expansion's logo from the client, else its name as text.
  const logo = (key, cls = "logo") => (logos.has(`${key}-${L()}`)
    ? `<img class="${cls}" src="game/logos/${key}-${L()}.png" alt="${esc(expName(key, L()))}">`
    : `<span class="${cls} logo-text">${esc(expName(key, L(), true))}</span>`);

  // ---- expansion chips ----
  const counts = countByExpansion(zones);
  const chips = new Map();
  for (const e of EXPANSIONS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.exp = e.key;
    b.addEventListener("click", () => {
      if (state.exps.has(e.key)) state.exps.delete(e.key);
      else state.exps.add(e.key);
      applyFilters();
    });
    chips.set(e.key, b);
    $("exps").append(b);
  }
  function renderChips() {
    for (const e of EXPANSIONS) {
      const b = chips.get(e.key);
      b.title = `${expName(e.key, L())} (${e.year}): ${counts[e.key]}`;
      b.innerHTML = `<span class="sw"></span><span class="nm">${logo(e.key, "chip-logo")}</span><span class="yr">${e.year}</span><span class="ct">${counts[e.key]}</span>`;
    }
  }

  // ---- language ----
  function applyLanguage() {
    document.documentElement.lang = L();
    document.title = L() === "ja" ? "ヴァナ・ディール地図帳：拡張ディスク別 FFXI 世界地図" : "Vana'diel Atlas: Final Fantasy XI world map by expansion";
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = tr(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-ph]")) el.placeholder = tr(el.dataset.i18nPh);
    for (const el of document.querySelectorAll("[data-i18n-title]")) el.title = tr(el.dataset.i18nTitle);
    for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", tr(el.dataset.i18nAria));
    for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === L()));
    // search matches both languages: the shown name, and the other one as an extra name
    for (const z of zones) {
      const ja = names?.zones?.[z.id]?.ja;
      z.name = nameOf(z);
      z.aka = [L() === "ja" ? z.en : ja].filter(Boolean);
    }
    for (const z of zones) for (const el of els.get(z.id)) if (el.tagName === "BUTTON") el.setAttribute("aria-label", z.name);
    renderChips();
    applyFilters();
    if (state.selected != null) renderInfo(byId.get(state.selected));
    if (lb.zone) openLightbox(lb.zone, lb.idx);
    if (search.value) renderResults();
  }
  for (const b of document.querySelectorAll("[data-lang]")) {
    b.addEventListener("click", () => {
      state.lang = b.dataset.lang;
      saveSettings();
      applyLanguage();
    });
  }

  // ---- filters ----
  function applyFilters() {
    const tl = timelineIndex(state.exps);
    if (tl >= 0) $("timeline").value = String(tl);
    const step = tl >= 0 ? EXP_KEYS[tl] : null;
    $("tlOut").textContent = step ? `${expName(step, L())} (${EXP_BY_KEY[step].year})` : tr("custom");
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
    const hasMap = gameMaps?.[z.id]?.length;
    tip.innerHTML = `<b>${esc(nameOf(z))}</b><span class="tip-exp" data-exp="${z.exp}">${esc(expName(z.exp, L(), true))}</span>`
      + `${z.kind !== "field" ? `<span class="tip-kind">${esc(kindName(z.kind, L()))}</span>` : ""}`
      + `${hasMap ? `<span class="tip-kind">${esc(tr("areaMap"))} ×${hasMap}</span>` : ""}`;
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
    `<button class="link-btn goto" data-goto="${z.id}" data-exp="${z.exp}"><span class="sw"></span>${esc(nameOf(z))}</button>`;
  const mapUrl = (zone, idx) => `game/maps/${zone}-${idx}.webp`;

  // The area's own in-game map(s): a picture with a button per floor; click it for the large view.
  function mapSection(z) {
    if (!gameMaps) return `<h3>${esc(tr("areaMap"))}</h3><p class="note">${esc(tr("noGame"))}</p>`;
    const floors = gameMaps[z.id] || [];
    if (!floors.length) return `<h3>${esc(tr("areaMap"))}</h3><p class="note">${esc(tr("noMap"))}</p>`;
    const tabs = floors.length > 1
      ? `<div class="floors" role="tablist">${floors.map((f, i) => `<button role="tab" class="floor" data-floor="${i}" aria-selected="${i === 0}">${i + 1}</button>`).join("")}</div>`
      : "";
    return `<h3>${esc(tr("areaMap"))}${floors.length > 1 ? ` <span class="count">${esc(tr("floor", { n: `1/${floors.length}` }))}</span>` : ""}</h3>${tabs}
      <button class="mini-map" id="miniMap" title="${esc(tr("enlarge"))}"><img id="miniMapImg" src="${mapUrl(z.id, floors[0].map)}" alt="${esc(nameOf(z))}" width="${floors[0].w}" height="${floors[0].h}"></button>`;
  }

  function renderInfo(z) {
    const e = EXP_BY_KEY[z.exp];
    const parent = z.parent != null ? byId.get(z.parent) : null;
    const besideOf = z.besideOf != null ? byId.get(z.besideOf) : null;
    const kids = (children.get(z.id) || []).slice().sort(byName);
    let where;
    if (z.shape) where = tr("drawn");
    else if (z.near && (parent || besideOf)) where = tr("beside", { p: esc(nameOf(parent || besideOf)) });
    else if (z.at) where = tr("marked");
    else where = tr("notOnMap");
    const other = L() === "ja" ? z.en : names?.zones?.[z.id]?.ja;
    $("infoBody").innerHTML = `
      <h2>${esc(nameOf(z))}</h2>
      ${other && other !== nameOf(z) ? `<p class="alt-name">${esc(other)}</p>` : ""}
      <p class="badge" data-exp="${e.key}">${logo(e.key, "badge-logo")}<span>${esc(expName(e.key, L()))} &middot; ${e.year}</span></p>
      <dl>
        <dt>${esc(tr("type"))}</dt><dd>${esc(kindName(z.kind, L()))}</dd>
        ${z.region ? `<dt>${esc(tr("region"))}</dt><dd>${esc(regionName(z.region, names, L()))}</dd>` : ""}
        ${z.released ? `<dt>${esc(tr("added"))}</dt><dd>${esc(z.released)}</dd>` : ""}
        <dt>${esc(tr("onMap"))}</dt><dd>${where}</dd>
      </dl>
      ${mapSection(z)}
      ${z.note && L() === "en" ? `<p class="note">${esc(z.note)}</p>` : ""}
      ${parent ? `<h3>${esc(tr("foundIn"))}</h3><p>${link(parent)}</p>` : ""}
      ${!parent && besideOf ? `<h3>${esc(tr("shownBeside"))}</h3><p>${link(besideOf)}</p>` : ""}
      ${kids.length ? `<h3>${esc(tr("reached", { n: kids.length }))}</h3><div class="kids">${kids.map(link).join("")}</div>` : ""}
      <p class="actions"><button class="btn" id="zoomTo">${esc(tr("zoomTo"))}</button></p>`;
    $("info").hidden = false;
    $("zoomTo").addEventListener("click", () => flyToZone(z));
    const floors = gameMaps?.[z.id] || [];
    let shown = 0;
    $("miniMap")?.addEventListener("click", () => openLightbox(z, shown));
    for (const b of $("infoBody").querySelectorAll("[data-floor]")) {
      b.addEventListener("click", () => {
        shown = Number(b.dataset.floor);
        $("miniMapImg").src = mapUrl(z.id, floors[shown].map);
        for (const o of $("infoBody").querySelectorAll("[data-floor]")) o.setAttribute("aria-selected", String(o === b));
        const c = $("infoBody").querySelector("h3 .count");
        if (c) c.textContent = tr("floor", { n: `${shown + 1}/${floors.length}` });
      });
    }
  }

  document.addEventListener("click", (ev) => {
    const g = ev.target.closest?.("[data-goto]");
    if (!g) return;
    closeLightbox();
    select(Number(g.dataset.goto));
    $("results").hidden = true;
  });
  $("infoClose").addEventListener("click", () => select(null));

  // ---- the large area map (lightbox): wheel or pinch to zoom, drag to move, arrows for floors ----
  const lb = { zone: null, idx: 0, s: 1, x: 0, y: 0 };
  const lbImg = $("lbImg");
  function openLightbox(z, idx) {
    const floors = gameMaps?.[z.id] || [];
    if (!floors.length) return;
    lb.zone = z;
    lb.idx = (idx + floors.length) % floors.length;
    lbImg.src = mapUrl(z.id, floors[lb.idx].map);
    lbImg.alt = nameOf(z);
    $("lbTitle").textContent = nameOf(z);
    $("lbFloor").textContent = floors.length > 1 ? tr("floor", { n: `${lb.idx + 1}/${floors.length}` }) : "";
    $("lbPrev").hidden = $("lbNext").hidden = floors.length < 2;
    $("lightbox").hidden = false;
    document.body.classList.add("lb-open");
    resetLb();
    $("lbClose").focus({ preventScroll: true });
  }
  function closeLightbox() {
    if ($("lightbox").hidden) return;
    $("lightbox").hidden = true;
    document.body.classList.remove("lb-open");
    lb.zone = null;
  }
  const lbApply = () => (lbImg.style.transform = `translate(${lb.x}px, ${lb.y}px) scale(${lb.s})`);
  function resetLb() {
    lb.s = 1;
    lb.x = 0;
    lb.y = 0;
    lbApply();
  }
  $("lbClose").addEventListener("click", closeLightbox);
  $("lbPrev").addEventListener("click", () => openLightbox(lb.zone, lb.idx - 1));
  $("lbNext").addEventListener("click", () => openLightbox(lb.zone, lb.idx + 1));
  $("lightbox").addEventListener("click", (ev) => {
    if (ev.target === $("lightbox")) closeLightbox();
  });
  const stage = $("lbStage");
  stage.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const r = stage.getBoundingClientRect();
    const px = ev.clientX - r.left - r.width / 2, py = ev.clientY - r.top - r.height / 2;
    const k = Math.exp(-ev.deltaY * 0.0018);
    const s = Math.min(8, Math.max(1, lb.s * k));
    lb.x = px - (px - lb.x) * (s / lb.s);
    lb.y = py - (py - lb.y) * (s / lb.s);
    lb.s = s;
    if (s === 1) lb.x = lb.y = 0;
    lbApply();
  }, { passive: false });
  const lbPtr = new Map();
  stage.addEventListener("pointerdown", (ev) => {
    stage.setPointerCapture(ev.pointerId);
    lbPtr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  });
  stage.addEventListener("pointermove", (ev) => {
    const prev = lbPtr.get(ev.pointerId);
    if (!prev) return;
    const cur = { x: ev.clientX, y: ev.clientY };
    if (lbPtr.size === 1) {
      lb.x += cur.x - prev.x;
      lb.y += cur.y - prev.y;
    } else if (lbPtr.size === 2) {
      const other = [...lbPtr.entries()].find(([id]) => id !== ev.pointerId)[1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
      if (d0 > 0) lb.s = Math.min(8, Math.max(1, lb.s * (d1 / d0)));
    }
    lbPtr.set(ev.pointerId, cur);
    lbApply();
  });
  const lbEnd = (ev) => lbPtr.delete(ev.pointerId);
  stage.addEventListener("pointerup", lbEnd);
  stage.addEventListener("pointercancel", lbEnd);
  stage.addEventListener("dblclick", () => (lb.s > 1 ? resetLb() : ((lb.s = 2.5), lbApply())));
  // the large map takes the keys while it is open (before the map's own arrow keys)
  window.addEventListener("keydown", (ev) => {
    if ($("lightbox").hidden) return;
    const keys = {
      Escape: closeLightbox,
      ArrowLeft: () => openLightbox(lb.zone, lb.idx - 1),
      ArrowRight: () => openLightbox(lb.zone, lb.idx + 1),
      "0": resetLb,
    };
    if (keys[ev.key]) {
      ev.preventDefault();
      ev.stopPropagation();
      keys[ev.key]();
    } else if (["ArrowUp", "ArrowDown", "+", "=", "-"].includes(ev.key)) {
      ev.stopPropagation();
    }
  }, true);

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
      ? found.map((z, i) => `<li role="option" aria-selected="${i === active}" data-goto="${z.id}" data-exp="${z.exp}"><span class="sw"></span><span class="nm">${esc(z.name)}</span><span class="meta">${z.aka?.[0] ? `${esc(z.aka[0])} &middot; ` : ""}${esc(expName(z.exp, L(), true))} &middot; ${esc(kindName(z.kind, L()))}</span></li>`).join("")
      : `<li class="none">${esc(tr("noArea", { q }))}</li>`;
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
      if (!state.query) zs.sort(byName);
      html += `<h3 data-exp="${k}"><span class="sw"></span>${esc(expName(k, L()))} <span class="count">${zs.length}</span></h3><ul>`;
      html += zs.map((z) => `<li><button class="link-btn" data-goto="${z.id}">${esc(z.name)}</button><span class="kind">${gameMaps?.[z.id] ? '<span class="has-map" aria-hidden="true">▦</span> ' : ""}${z.kind === "field" ? "" : esc(kindName(z.kind, L()))}</span></li>`).join("");
      html += "</ul>";
    }
    $("list").innerHTML = html || `<p class="empty">${esc(tr("noMatch"))}</p>`;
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
  state.lang = pickLang(saved.lang, navigator.languages || [navigator.language]);
  if (saved.opacity) $("opacity").value = saved.opacity;
  mapEl.style.setProperty("--fill", $("opacity").value);
  for (const [id, key] of [["showShapes", "shapes"], ["showCities", "cities"], ["showDungeons", "dungeons"], ["showOther", "other"]]) {
    if (typeof saved[key] === "boolean") $(id).checked = saved[key];
    mapEl.classList.toggle(layerToggles[id], !$(id).checked);
  }
  setPanel(saved.panel ?? window.innerWidth > 720);

  const h = parseHash(location.hash);
  if (h.exps) state.exps = new Set(h.exps.filter((k) => EXP_BY_KEY[k]));
  applyLanguage();
  if (h.s) viewer.setView(centreOn(h.cx, h.cy, h.s, viewer.screen));
  else viewer.setView(homeView(), { silent: true });
  if (h.area != null && byId.has(h.area)) select(h.area, { fly: !h.s });
  drawMinimap();
}

main().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<p class="noscript">The map could not load: ${esc(err.message)}</p>`);
});
