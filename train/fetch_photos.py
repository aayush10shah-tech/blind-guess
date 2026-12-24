"""Download small versions of CC0 / public-domain photographs from Wikimedia Commons.

Usage: python fetch_photos.py OUT_DIR
Writes OUT_DIR/*.jpg and photos.json (title, author, license, page) next to this script.
Only "Quality images" that Commons marks CC0 or public domain are used.
One request at a time, with pauses, and it waits as long as the server asks.
"""
import html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "photo-list-script/1.0"}
CATS = """animals|architecture|plants|landscapes|vehicles|food|nature|buildings|bridges|birds|insects
trees|flowers|mountains|water|streets|interiors|sculptures|fungi|rocks|textures|snow|beaches|forests
roads|ships|trains|mammals|agriculture|churches|castles|clouds|lakes|rivers|furniture|tools""".replace("\n", "|").split("|")
WANT = 330

def fetch(url, pause):
    for _ in range(5):
        time.sleep(pause)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): return None
            wait = e.headers.get("Retry-After", "")
            pause = min(120, int(wait) + 1 if wait.isdigit() else 30); print("asked to wait", pause, flush=True)
        except OSError:
            pause = 10

def call(**q):
    raw = fetch(API + "?" + urllib.parse.urlencode(q | {"format": "json", "action": "query", "maxlag": 5}), 1.5)
    return json.loads(raw) if raw else {}

def listing(cat):
    out, cont = [], {}
    for _ in range(2):
        d = call(generator="categorymembers", gcmtitle=f"Category:Quality images of {cat}", gcmtype="file", gcmlimit=100,
                 prop="imageinfo", iiprop="url|mime|extmetadata", iiurlwidth=500, iiextmetadatafilter="LicenseShortName|Artist", **cont)
        for p in d.get("query", {}).get("pages", {}).values():
            ii = p.get("imageinfo", [{}])[0]; meta = ii.get("extmetadata", {})
            lic = meta.get("LicenseShortName", {}).get("value", "")
            if ii.get("mime") == "image/jpeg" and re.match(r"(CC0|Public domain)", lic, re.I) and ii.get("thumburl"):
                who = html.unescape(re.sub(r"<[^>]+>", "", meta.get("Artist", {}).get("value", ""))).strip()
                out.append({"title": p["title"][5:], "author": " ".join(who.split())[:80], "license": lic, "page": ii["descriptionurl"], "thumb": ii["thumburl"]})
        cont = d.get("continue") or {}
        if not cont: break
    return out

if __name__ == "__main__":
    os.makedirs(sys.argv[1], exist_ok=True)
    lists = [listing(c) for c in CATS]
    print("found", sum(map(len, lists)), flush=True)
    seen, picks = set(), []
    while any(lists) and len(picks) < WANT:          # one from each subject in turn, so no subject dominates
        for l in lists:
            if l:
                p = l.pop(0)
                if p["title"] not in seen and len(picks) < WANT:
                    seen.add(p["title"]); picks.append(p)
    got = []
    for i, p in enumerate(picks):
        raw = fetch(p.pop("thumb"), .4)
        if raw:
            p["file"] = f"{i:04d}.jpg"; got.append(p)
            with open(os.path.join(sys.argv[1], p["file"]), "wb") as f: f.write(raw)
        if i % 50 == 49: print(i + 1, "tried", len(got), "saved", flush=True)
    json.dump(got, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "photos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(picks), "picked", len(got), "downloaded")
