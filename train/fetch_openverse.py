"""Add CC0 photographs found through Openverse (https://openverse.org). Usage: python fetch_openverse.py OUT_DIR
Eight searches (the service allows ten a day without a key), at most three photos per photographer per search."""
import collections, json, os, sys, time, urllib.parse
from fetch_photos import fetch

here = os.path.dirname(os.path.abspath(__file__))
got = []
for q in ("forest", "city building", "bird", "kitchen", "mountain lake", "market", "flower garden", "bridge"):
    raw = fetch("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "license": "cc0", "category": "photograph", "page_size": 20}), 1)
    n = collections.Counter()
    for r in json.loads(raw)["results"] if raw else []:
        n[r["creator"]] += 1
        img = fetch(r["thumbnail"], .8) if n[r["creator"]] <= 3 else None
        if img and img[:2] == b"\xff\xd8":
            name = f"ov{len(got):03d}.jpg"; open(os.path.join(sys.argv[1], name), "wb").write(img)
            got.append({"title": (r["title"] or "")[:120], "author": (r["creator"] or "")[:80], "license": "CC0", "page": r["foreign_landing_url"], "file": name})
    print(q, len(got), flush=True)
json.dump(got, open(os.path.join(here, "photos-openverse.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
