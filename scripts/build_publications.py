"""Parse the CV article lists into public/data/publications.json and add OpenAlex citation counts.
Usage: python3 scripts/build_publications.py <cv.txt>"""
import json, re, sys, time, urllib.request, urllib.parse
from pathlib import Path

src = Path(sys.argv[1]).read_text()
def section(start, end):
    a = src.index(start); b = src.index(end, a)
    return src[a:b]
sections = {
    "intl": section("A. Uluslararası Hakemli", "B. Ulusal Hakemli"),
    "natl": section("B. Ulusal Hakemli", "C. Kitap"),
}
pat = re.compile(r"^\d+\\\.\s+(?P<authors>.+?)\s+\((?P<year>\d{4})\)\.\s+(?P<rest>.+)$")
pubs, seen = [], set()
for scope, text in sections.items():
    for line in text.splitlines():
        m = pat.match(line.strip())
        if not m: continue
        rest = re.sub(r"\s*\((Yayın|Kontrol) No:[^)]*\)\s*$", "", m["rest"])
        doi = None
        dm = re.search(r"Doi:\s*(10\.\S+?)[.,]?(\s|$)", rest)
        if dm: doi = dm.group(1).rstrip(".,"); rest = rest[:dm.start()].rstrip(" ,.")
        # title = up to first ". " followed by journal
        parts = re.split(r"(?<=[A-Za-z0-9)\]?])\s?\.{1,2}\s+", rest, maxsplit=1)
        title = parts[0].strip()
        venue = parts[1].strip().rstrip(" ,.") if len(parts) > 1 else ""
        journal = re.split(r",\s*\d", venue)[0].strip(" ,.")
        key = (doi or "").lower() or re.sub(r"\W+", "", title.lower())
        if key in seen: continue
        seen.add(key)
        authors = [a.strip() for a in m["authors"].split(",") if a.strip()]
        pubs.append({"title": title, "journal": journal, "year": int(m["year"]), "doi": doi,
                     "authors": len(authors), "scope": scope,
                     "position": next((i+1 for i,a in enumerate(authors) if a.upper().startswith("ALTUN A")), None)})

# Papers newer than the CV (from Google Scholar / OpenAlex), kept in scripts/publications_extra.json
extra_path = Path(__file__).with_name("publications_extra.json")
if extra_path.exists():
    for e in json.loads(extra_path.read_text()):
        key = (e.get("doi") or "").lower() or re.sub(r"\W+", "", e["title"].lower())
        if key in seen: continue
        seen.add(key)
        pubs.append({"authors": None, "position": None, **e})

# OpenAlex citation counts (DOIs only, batches of 50)
dois = [p["doi"] for p in pubs if p["doi"]]
cites, topics = {}, {}
for i in range(0, len(dois), 50):
    batch = dois[i:i+50]
    url = "https://api.openalex.org/works?per-page=50&select=doi,cited_by_count,primary_topic&filter=doi:" + "|".join(urllib.parse.quote(d, safe="/.") for d in batch)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "personal-site-build"}), timeout=30) as r:
            for w in json.load(r)["results"]:
                d = (w.get("doi") or "").replace("https://doi.org/", "").lower()
                cites[d] = w.get("cited_by_count", 0)
                t = (w.get("primary_topic") or {}).get("field") or {}
                topics[d] = t.get("display_name")
    except Exception as e:
        print("openalex batch failed:", e)
    time.sleep(0.3)
for p in pubs:
    d = (p["doi"] or "").lower()
    p["cites"] = cites.get(d)
    p["field"] = topics.get(d)
pubs.sort(key=lambda p: (-p["year"], -(p["cites"] or 0)))
Path("public/data/publications.json").write_text(json.dumps(pubs, ensure_ascii=False, indent=1))
print(len(pubs), "pubs;", sum(1 for p in pubs if p["doi"]), "with DOI;", sum(1 for p in pubs if p["cites"] is not None), "with cites;",
      "total cites", sum(p["cites"] or 0 for p in pubs))
for p in sorted(pubs, key=lambda p: -(p["cites"] or 0))[:6]: print(p["cites"], p["year"], p["title"][:80], "|", p["journal"][:40])
from collections import Counter; print(Counter(p["field"] for p in pubs).most_common(8))
