// The page's words in English and Japanese, free of the DOM so it can be tested.
// Area and region names come from the player's FFXI client (game/names.json); these are the page's own words.

export const LANGS = ["en", "ja"];

export const STRINGS = {
  title: { en: "Vana'diel Atlas", ja: "ヴァナ・ディール地図帳" },
  search: { en: "Find an area (press /)", ja: "エリアを検索（/ キー）" },
  worldAsOf: { en: "World as of", ja: "この時点の世界" },
  today: { en: "today", ja: "現在" },
  custom: { en: "custom choice", ja: "カスタム" },
  newOnly: { en: "Highlight only what that step added", ja: "その時に追加されたエリアだけを強調" },
  expansions: { en: "Expansions", ja: "拡張ディスク" },
  all: { en: "All", ja: "すべて" },
  none: { en: "None", ja: "なし" },
  show: { en: "Show", ja: "表示" },
  shapes: { en: "Coloured areas", ja: "色分けエリア" },
  cities: { en: "Cities", ja: "街" },
  dungeons: { en: "Dungeons", ja: "ダンジョン" },
  other: { en: "Battlefields, instances, other", ja: "バトルフィールド・インスタンスほか" },
  strength: { en: "Colour strength", ja: "色の濃さ" },
  allAreas: { en: "All areas", ja: "全エリア" },
  noMatch: { en: "No areas match.", ja: "該当するエリアはありません。" },
  noArea: { en: 'No area called "{q}"', ja: "「{q}」というエリアはありません" },
  credit: {
    en: "Base map: a fan-made world map of Vana'diel. Areas sorted by the expansion that added them. Final Fantasy XI is © Square Enix; this is an unofficial fan page.",
    ja: "背景地図：ファンが作成したヴァナ・ディール世界地図。エリアは追加された拡張ディスクごとに色分けしています。FINAL FANTASY XI は © SQUARE ENIX。非公式のファンページです。",
  },
  type: { en: "Type", ja: "種類" },
  region: { en: "Region", ja: "地方" },
  added: { en: "Added", ja: "追加" },
  onMap: { en: "On this map", ja: "この地図では" },
  drawn: { en: "Drawn on the map (coloured area).", ja: "地図に描かれています（色分けエリア）。" },
  beside: { en: "Not drawn on the map; marked beside {p}.", ja: "地図には描かれていません。{p} の横に表示しています。" },
  marked: { en: "Marked where it appears on the map.", ja: "地図上の位置に表示しています。" },
  notOnMap: { en: "Not on the map.", ja: "地図にはありません。" },
  foundIn: { en: "Found in", ja: "入口のあるエリア" },
  shownBeside: { en: "Shown beside", ja: "表示位置" },
  reached: { en: "Reached from here ({n})", ja: "ここから行けるエリア（{n}）" },
  zoomTo: { en: "Zoom to it", ja: "ここへ移動" },
  close: { en: "Close (Esc)", ja: "閉じる（Esc）" },
  areaMap: { en: "Area map", ja: "エリアマップ" },
  floor: { en: "Map {n}", ja: "マップ {n}" },
  noMap: { en: "The game has no map of this area.", ja: "このエリアのマップはゲームにありません。" },
  noGame: { en: "Area maps need the FFXI client: run tools/extract_game.py.", ja: "エリアマップには FFXI クライアントが必要です（tools/extract_game.py）。" },
  enlarge: { en: "Click to enlarge", ja: "クリックで拡大" },
  prevNext: { en: "Previous / next map (arrow keys)", ja: "前／次のマップ（矢印キー）" },
  zoomIn: { en: "Zoom in (+)", ja: "拡大（+）" },
  zoomOut: { en: "Zoom out (-)", ja: "縮小（-）" },
  zoomFit: { en: "Whole world (0)", ja: "世界全体（0）" },
  panel: { en: "Show or hide the controls", ja: "操作パネルの表示／非表示" },
  language: { en: "Language", ja: "言語" },
  overview: { en: "Overview map: click to jump", ja: "全体図：クリックで移動" },
  groupBy: { en: "Colour and group by", ja: "色分け・グループ" },
  groupExp: { en: "Expansion", ja: "拡張" },
  groupLand: { en: "Land", ja: "大陸" },
  groupRegion: { en: "Region", ja: "地方" },
  groupKind: { en: "Type", ja: "種類" },
  legendHint: { en: "Click a group to fly to it.", ja: "グループをクリックで移動" },
  land: { en: "Land", ja: "大陸" },
  noRegion: { en: "No region", ja: "地方なし" },
  links: { en: "Connections between areas", ja: "エリア間のつながり" },
  names: { en: "Names on the map", ja: "地図上のエリア名" },
  namesOff: { en: "Off", ja: "なし" },
  namesMain: { en: "English", ja: "日本語" },
  namesBoth: { en: "Both", ja: "両方" },
  ptNm: { en: "NMs", ja: "NM" },
  ptQuest: { en: "Quest NPCs", ja: "クエストNPC" },
  ptMission: { en: "Mission NPCs", ja: "ミッションNPC" },
  ptShow: { en: "Show on the map", ja: "地図に表示" },
  nmList: { en: "Notorious monsters ({n})", ja: "ノートリアスモンスター（{n}）" },
  questNpcs: { en: "Quest NPCs ({n})", ja: "クエストNPC（{n}）" },
  missionNpcs: { en: "Mission NPCs ({n})", ja: "ミッションNPC（{n}）" },
  quests: { en: "Quests ({n})", ja: "クエスト（{n}）" },
  missions: { en: "Missions ({n})", ja: "ミッション（{n}）" },
  drops: { en: "Drops", ja: "ドロップ" },
  noSpot: { en: "no fixed spot", ja: "位置不定" },
  ptsHint: { en: "Point at a mark, or a name below, for its details.", ja: "マークや下の名前にカーソルを合わせると詳細を表示します。" },
  ptCounts: { en: "NMs {nm} · quest NPCs {q} · mission NPCs {m}", ja: "NM {nm}・クエストNPC {q}・ミッションNPC {m}" },
  ptExit: { en: "Exits", ja: "出口" },
  toArea: { en: "To {a}", ja: "{a}へ" },
  boatTo: { en: "Boat to {a}: board here", ja: "{a}行きの船：ここで乗船" },
  airshipTo: { en: "Airship to {a}: board here", ja: "{a}行きの飛空艇：ここで乗船" },
  exitClick: { en: "Click to go to that area", ja: "クリックでそのエリアへ" },
  wayBoat: { en: "boat", ja: "船" },
  wayAirship: { en: "airship", ja: "飛空艇" },
  wayWaypoint: { en: "waypoint", ja: "ウェイポイント" },
  wayDoor: { en: "door", ja: "扉" },
  wayDevice: { en: "transit device", ja: "転送装置" },
  wayPortal: { en: "portal", ja: "次元の門" },
  wayMaw: { en: "Cavernous Maw", ja: "過去への入口" },
  wayVortex: { en: "Swirling Vortex", ja: "光の渦" },
  arrived: { en: "You came from {a}.", ja: "{a}から来ました。" },
  arrivedAt: { en: "You came from {a}: you arrive at {g} (the marked exit).", ja: "{a}から来ました：{g}（印の出口）に到着します。" },
  goBack: { en: "Go back", ja: "戻る" },
  arrivedHere: { en: "You arrive here from {a}", ja: "{a}からここに到着" },
  routeH: { en: "Way to another area", ja: "ほかのエリアへの行き方" },
  routeTo: { en: "Where to? Type an area", ja: "行き先のエリア名を入力" },
  routePick: { en: "Pick on the map", ja: "地図で選ぶ" },
  routePicking: { en: "Click the area to go to on the map (Esc to cancel).", ja: "地図で行き先のエリアをクリック（Esc で中止）。" },
  routeNone: { en: "No known way from {a} to {b}.", ja: "{a}から{b}への行き方が見つかりません。" },
  routeCount: { en: "{n} areas on the way", ja: "{n}エリアを通過" },
  routeStart: { en: "Start here", ja: "出発" },
  rWalk: { en: "Walk in from {p}", ja: "{p}から歩いて入る" },
  rExit: { en: " (leave {p} at {g})", ja: "（{p}の{g}から出る）" },
  rBoat: { en: "Boat from {p}", ja: "{p}から船" },
  rAirship: { en: "Airship from {p}", ja: "{p}から飛空艇" },
  rBoard: { en: " (board at {g})", ja: "（{g}で乗船）" },
  rEntry: { en: "Entered from {p} (an NPC, a battlefield entrance or a warp)", ja: "{p}から入る（NPC・バトルフィールドの入口・ワープ）" },
  rVia: { en: ", on the {v}", ja: "、{v}" },
  rWay: { en: "{w} from {p}", ja: "{p}から{w}" },
  rWayAt: { en: " (at {g})", ja: "（{g}）" },
  routeShow: { en: "Show the whole route", ja: "ルート全体を表示" },
  routeClear: { en: "Clear", ja: "消去" },
  regionTip: { en: "{n} areas · click to zoom in", ja: "{n}エリア・クリックで拡大" },
  expandAll: { en: "Expand all", ja: "すべて開く" },
  collapseAll: { en: "Collapse all", ja: "すべて閉じる" },
  resize: { en: "Drag to change the width (double-click to reset)", ja: "ドラッグで幅を変更（ダブルクリックで元に戻す）" },
  connects: { en: "Connects to ({n})", ja: "つながっているエリア（{n}）" },
  mapCredit: {
    en: "Area maps from your FFXI client (© Square Enix); HD maps where installed by Remapster (spalose, CC BY-SA 4.0).",
    ja: "エリアマップは FFXI クライアントより（© SQUARE ENIX）。HD マップは Remapster（spalose、CC BY-SA 4.0）。",
  },
};

// Expansion names: [full, short]
export const EXP_NAMES = {
  original: { en: ["Original release", "Original"], ja: ["ファイナルファンタジーXI", "オリジナル"] },
  zilart: { en: ["Rise of the Zilart", "Zilart"], ja: ["ジラートの幻影", "ジラート"] },
  cop: { en: ["Chains of Promathia", "Promathia"], ja: ["プロマシアの呪縛", "プロマシア"] },
  toau: { en: ["Treasures of Aht Urhgan", "Aht Urhgan"], ja: ["アトルガンの秘宝", "アトルガン"] },
  wotg: { en: ["Wings of the Goddess", "Goddess"], ja: ["アルタナの神兵", "アルタナ"] },
  abyssea: { en: ["Abyssea add-ons", "Abyssea"], ja: ["禁断の地アビセア", "アビセア"] },
  soa: { en: ["Seekers of Adoulin", "Adoulin"], ja: ["アドゥリンの魔境", "アドゥリン"] },
  rov: { en: ["Rhapsodies of Vana'diel era", "Rhapsodies"], ja: ["ヴァナ・ディールの星唄", "星唄"] },
  tvr: { en: ["The Voracious Resurgence era", "Voracious"], ja: ["蝕世のエンブリオ", "エンブリオ"] },
};

export const KIND_NAMES = {
  field: { en: "Field", ja: "フィールド" },
  city: { en: "City", ja: "街" },
  dungeon: { en: "Dungeon", ja: "ダンジョン" },
  battlefield: { en: "Battlefield", ja: "バトルフィールド" },
  instance: { en: "Instanced area", ja: "インスタンスエリア" },
  transport: { en: "Ship or airship", ja: "船・飛空艇" },
  other: { en: "Other", ja: "その他" },
};

export function pickLang(saved, navLangs = []) {
  if (LANGS.includes(saved)) return saved;
  return [...navLangs].some((l) => String(l).toLowerCase().startsWith("ja")) ? "ja" : "en";
}

// A page string, with {name} parts filled in. Unknown keys come back as the key (easy to spot).
export function t(key, lang, vars = {}) {
  const e = STRINGS[key];
  const s = e ? (e[lang] ?? e.en) : key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export const expName = (key, lang, short = false) => (EXP_NAMES[key]?.[lang] || EXP_NAMES[key]?.en || [key, key])[short ? 1 : 0];
export const kindName = (key, lang) => KIND_NAMES[key]?.[lang] || KIND_NAMES[key]?.en || key;

// An area's name in a language: the client's Japanese name when there is one, else the catalogue's (English).
export function areaName(zone, names, lang) {
  return (lang === "ja" && names?.zones?.[zone.id]?.ja) || zone.en || zone.name; // en: the page swaps name per language
}

// The other language's name of an area (shown under the main one), or "" when there is none or it is the same.
export function otherName(zone, names, lang) {
  const ja = names?.zones?.[zone.id]?.ja;
  const en = zone.en || zone.name;
  const other = lang === "ja" ? en : ja;
  return other && other !== areaName(zone, names, lang) ? other : "";
}

// A region's name: Japanese from the client's list when it knows the region, else as it is.
export function regionName(region, names, lang) {
  if (!region) return region;
  return (lang === "ja" && names?.regions?.[region]) || region;
}
