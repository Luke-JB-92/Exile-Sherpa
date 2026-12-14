# Item picture links (base types and uniques) from Exiled Exchange 2's items.ndjson (MIT).
# The links point to GGG's public image CDN (web.poecdn.com); no game files are read.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
out = {}
for line in open(src, encoding="utf-8"):
    d = json.loads(line)
    if d.get("namespace") not in ("ITEM", "UNIQUE"):
        continue
    icon = d.get("icon") or ""
    if not icon.startswith("https://web.poecdn.com/"):
        continue
    out.setdefault(d["name"], icon[len("https://web.poecdn.com/"):])
json.dump(out, open(dst, "w", encoding="utf-8"), separators=(",", ":"), sort_keys=True)
print(len(out))
