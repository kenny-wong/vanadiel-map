"""Fetch a picture of every big NM on the world map (HNMs and big pop NMs) from BG Wiki, for its icon and tooltip.

Reads the names from public/game/mobs.json (python tools/extract_mobs.py). For each NM it asks BG Wiki's MediaWiki API
for the NM's page (following redirects, else a search hit with the same name), takes the picture named after the NM on
that page, else BG Wiki's picture of the NM's family ("Category-<family>") or of the model it uses ("Wyrm 4"),
and saves a 200 px wide WebP.

The pictures are screenshots of Final Fantasy XI (c) Square Enix uploaded to BG Wiki, so like the client's maps they
go into the git-ignored public/game/ folder and never into git:
    public/game/pics/<file>.webp
    public/game/pics.json     {"src": "BG Wiki", "url": "https://www.bg-wiki.com/ffxi/",
                               "nm": {name: [file, page title, "own" | "family"]}}

Polite: titles are asked 50 at a time and pictures are fetched one at a time with a pause. Pictures already saved are
kept (delete public/game/pics/ to fetch them all again).

    python tools/fetch_pics.py [--wait 0.6]
"""
import argparse
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "public" / "game"
API = "https://www.bg-wiki.com/api.php"
WIKI = "https://www.bg-wiki.com/ffxi/"
AGENT = "VanadielAtlas/1.8 (unofficial fan map; one-off picture fetch)"
WIDTH = 200
# item pictures, icons and badges on an NM's page, never the NM
SKIP = re.compile(r"(icon|description|qmark|aggro|ffxidb|atma|check|damage|blunt|h2h|slashing|piercing|ranged|"
                  r"copy image|passive|markers|^file:blue\.|(^|[\s_:])map([\s_.]|$)|\.gif$|\.svg$|logo|banner|button|arrow)", re.I)

MODEL = re.compile(r"^[A-Za-z' -]+ \d+$")  # a model picture: "Wyrm 4", "Dragon 2"


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": AGENT})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(2 + 3 * i)


def api(**params):
    params = {**params, "format": "json", "formatversion": "2"}
    return json.loads(get(API + "?" + urllib.parse.urlencode(params)))


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def pick(name, images):
    """(file, "own" | "family"): the page's picture named after the NM, else its family's; None without either."""
    titles = [i["title"] for i in images or []]
    want = norm(name)
    for f in titles:
        stem = f.split(":", 1)[1].rsplit(".", 1)[0]
        if not SKIP.search(f) and not stem.lower().startswith("category-") and want in norm(stem):
            return f, "own"
    for f in titles:
        if f.split(":", 1)[1].lower().startswith("category-") and not SKIP.search(f):
            return f, "family"
    # newer pages show the model the NM uses ("Wyrm 4.png")
    rest = [f for f in titles if not SKIP.search(f) and MODEL.match(f.split(":", 1)[1].rsplit(".", 1)[0])]
    return (rest[0], "family") if rest else None


def pages_of(names):
    """{name: (page title, (file, whose) or None)} for the names that have a BG Wiki page."""
    out = {}
    names = list(names)
    for i in range(0, len(names), 50):
        part = names[i:i + 50]
        r = api(action="query", titles="|".join(part), prop="images", imlimit="max", redirects="1")
        q = r.get("query", {})
        back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        redir = {n["to"]: back.get(n["from"], n["from"]) for n in q.get("redirects", [])}
        for p in q.get("pages", []):
            if p.get("missing"):
                continue
            t = p["title"]
            asked = redir.get(t, back.get(t, t))
            out[asked] = (t, pick(asked, p.get("images")))
    return out


def search(name):
    """(page title, (file, whose) or None) for a page whose title is the name written another way ("Lamie No.9")."""
    r = api(action="query", list="search", srsearch=name, srnamespace="0", srlimit="3")
    for hit in r.get("query", {}).get("search", []):
        t = hit["title"]
        if norm(t) == norm(name):
            p = api(action="query", titles=t, prop="images", imlimit="max")["query"]["pages"][0]
            return t, pick(name, p.get("images"))
    return None


def thumbs(files):
    """{file: url of a WIDTH px wide copy}"""
    out = {}
    files = list(files)
    for i in range(0, len(files), 50):
        r = api(action="query", titles="|".join(files[i:i + 50]), prop="imageinfo", iiprop="url", iiurlwidth=str(WIDTH))
        for p in r.get("query", {}).get("pages", []):
            info = (p.get("imageinfo") or [{}])[0]
            url = info.get("thumburl") or info.get("url")
            if url:
                out[p["title"]] = url
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wait", type=float, default=0.6, help="seconds between picture downloads")
    args = ap.parse_args()
    mobs = json.loads((GAME / "mobs.json").read_text(encoding="utf-8"))
    names = sorted({k[3] for k in mobs.get("keys", []) if k[0] in ("hnm", "pop")})
    print(f"{len(names)} big NMs")

    found = pages_of(names)
    for n in names:
        if n not in found or not found[n][1]:
            hit = search(n)
            if hit and hit[1]:
                found[n] = hit
            time.sleep(args.wait)
    urls = thumbs({got[0] for _, got in found.values() if got})

    (GAME / "pics").mkdir(parents=True, exist_ok=True)
    index = {}
    missing = []
    for n in names:
        page, got = found.get(n, (None, None))
        if not got or got[0] not in urls:
            missing.append(n)
            continue
        f, whose = got
        name = re.sub(r"[^a-z0-9]+", "-", f.split(":", 1)[1].rsplit(".", 1)[0].lower()).strip("-") + ".webp"
        out = GAME / "pics" / name
        if not out.exists():
            im = Image.open(io.BytesIO(get(urls[f]))).convert("RGB")
            if im.width > WIDTH:
                im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
            im.save(out, "WEBP", quality=80, method=6)
            time.sleep(args.wait)
        index[n] = [name, page, whose]
    (GAME / "pics.json").write_text(json.dumps({"src": "BG Wiki", "url": WIKI, "nm": index}, ensure_ascii=False,
                                               separators=(",", ":")), encoding="utf-8")
    used = {v[0] for v in index.values()}
    for old in (GAME / "pics").glob("*.webp"):
        if old.name not in used:
            old.unlink()
    own = sum(1 for v in index.values() if v[2] == "own")
    size = sum(p.stat().st_size for p in (GAME / "pics").glob("*.webp"))
    print(f"{len(index)} with a picture ({own} their own, {len(index) - own} their family's; "
          f"{len({v[0] for v in index.values()})} files, {size / 1e3:.0f} KB); none for {len(missing)}: {', '.join(missing)}")


if __name__ == "__main__":
    main()
