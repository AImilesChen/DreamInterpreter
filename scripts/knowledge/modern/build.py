"""Build local editorial material from pinned offline inputs. Never publishes."""
from pathlib import Path
import csv
import hashlib
import json
import re
import sqlite3
import zipfile
if __package__:
    from . import plan as candidates
else:
    import plan as candidates

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
BASE = ROOT / ".dream-data/knowledge"
OUT = BASE / "modern"
RAW = BASE / "raw"
COPY = ROOT / "docs/copy/02-dream-dictionary-and-search-copy.md"
PIN = "df8f0386cf29678361d3d952a5329940a2d7e506344a3600560739f1b0b0cdd1"
MILLER = "https://github.com/siteboss777-lgtm/miller-dream-dictionary/blob/012e9306329dca870080d2c295fac0e6d96f20c5/LICENSE"
INDEX = "https://noctely.com/api/public/dreams-index.json"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
RELATED = {"snake": "serpent reptile garden", "water": "river flood swimming", "teeth": "mirror face dentist"}


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def write(name, content):
    (OUT / name).write_text(content, encoding="utf8", newline="\n")


def rows(name):
    for line in (HERE / name).read_text("utf8").splitlines():
        yield line.split("\t")


def table(name, data):
    with (OUT / name).open("w", newline="", encoding="utf-8-sig") as f:
        csv.writer(f).writerows(data)


def originals():
    copy = COPY.read_text("utf8")
    result = {}
    for k, related in RELATED.items():
        block = re.split(r"^## \d+\. " + k.title() + r" Dream Meaning\s*$", copy, flags=re.M)[1].split("\n## ")[0]
        title, meta, _ = re.findall(r"^\| [^|]+ \| \x60([^\n]+?)\x60 \|", block, re.M)
        intro, *scenes = block.split("**Reflection question**")[0].split("### ")
        question = re.search(r"\*\*Reflection question\*\* \x60(.+?)\x60", block)[1]
        result[k] = dict(meaning=intro.strip().split("\n")[-1], scenes=[
            s.strip().replace("\n\n", " — ") for s in scenes], question=question,
            related=related.split(), origin="project-copy", seo=dict(title=title, description=meta))
    for k, related, meaning, first, second, question in rows("features.tsv"):
        if k in result:
            raise ValueError(k)
        result[k] = dict(meaning=meaning, scenes=[first, second], question=question,
                         related=related.split(), origin="original-draft",
                         seo=dict(title=f"{k.title()} Dream Meaning", description=meaning))
    return result


def references():
    data = [json.loads(line) for line in (BASE / "references.jsonl").read_text("utf8").splitlines()]
    records = {x["slug"]: x for x in data}
    if len(data) != len(records) or len(data) != 2255:
        raise ValueError("Reconcile changed inventory before using this edition")
    if any(r["source"] != "miller" or r["license"] != "CC0-1.0" for r in data):
        raise ValueError("Unknown source")
    return records


def planned():
    with (BASE / "topic-coverage.csv").open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def assemble(records):
    topics, assigned = {}, {}
    for label, words, meaning, first, second, question in rows("lenses.tsv"):
        if label in topics:
            raise ValueError(label)
        topics[label] = dict(meaning=meaning, scenes=[first, second], question=question)
        for k in words.split():
            if k in assigned or k not in records:
                raise ValueError(k)
            assigned[k] = label
    special = originals()
    if special.keys() - assigned.keys():
        raise ValueError("Missing topic for an individual entry")
    plan = {r["normalized"]: r for r in planned()}
    records = records.copy()
    for k, label, related, meaning, first, second, question in rows("supplement.tsv"):
        if k in records or label not in topics or plan[k]["has_core_text"] != "0":
            raise ValueError(k)
        title = plan[k]["label"].title()
        records[k] = dict(title=title, aliases=[title.lower()], category=plan[k]["category"], entries=[])
        assigned[k] = label
        special[k] = dict(meaning=meaning, scenes=[first, second], question=question,
                          related=related.split(), origin="project-plan",
                          seo=dict(title=f"{title} Dream Meaning", description=meaning))
    cards, held = {}, []
    for k, r in records.items():
        ids = [e["id"] for e in r["entries"]]
        if k not in assigned:
            held.append([k, " ".join(ids), "hold", "sensitivity_or_word_sense_review", 0])
            continue
        label = assigned[k]
        card = dict(slug=k, title=r["title"], aliases=r["aliases"], topic=label,
                    category=label.split(" / ")[0], planned_category=r["category"],
                    source_ids=ids, source_flags=sorted({flag for e in r["entries"] for flag in e["flags"]}),
                    publishable=False, review="needs_review")
        if k in special:
            card.update(kind="individual", **special[k])
        else:
            # Topic-level writing is stored once. Never export it as individual copy.
            links = [link["target"] for e in r["entries"] for link in e["links"]]
            near = [x for x in assigned if assigned[x] == label]
            suggestions = links + [x for x in near if x in special] + near
            card.update(kind="topic_only", related=list(dict.fromkeys(
                x for x in suggestions if x != k and x in assigned))[:3])
        cards[k] = card
    candidates.join_plan(cards, planned())
    for k, card in cards.items():
        if k in card["related"] or set(card["related"]) - cards.keys():
            raise ValueError(f"Bad link from {k}")
    return cards, topics, held


def optional_index(cards):
    raw = (RAW / "noctely-index.json").read_bytes()
    if hashlib.sha256(raw).hexdigest() != PIN:
        raise ValueError("Check index and attribution before replacing snapshot")
    index = json.loads(raw)
    if index["license"] != LICENSE:
        raise ValueError("Check license")
    links = {}
    for item in index["pillars"]:
        entry = item["en"]
        slug = entry["slug"]
        if slug in cards and item.get("reference"):
            if entry["url"] != "https://noctely.com/en/dreams/" + slug or slug in links:
                raise ValueError(slug)
            links[slug] = dict(reference=item["reference"], url=entry["url"])
    return dict(credit=index["recommendedCitation"], license=LICENSE, source=INDEX,
                changes="Selected exact English slug matches and retained reference labels and URLs only.",
                sha256=PIN, links=links)


def make_database(cards, topics):
    with sqlite3.connect(":memory:") as db:
        db.executescript("""
            CREATE TABLE topics(topic TEXT PRIMARY KEY, content TEXT NOT NULL);
            CREATE TABLE cards(slug TEXT PRIMARY KEY, title TEXT, topic TEXT REFERENCES topics,
                kind TEXT NOT NULL, publishable INTEGER NOT NULL CHECK(publishable=0), content TEXT NOT NULL);
            CREATE VIRTUAL TABLE lookup USING fts5(slug, title, aliases, topic, writing);
            CREATE TABLE candidate_plan(project_slug TEXT PRIMARY KEY, category TEXT NOT NULL,
                card_slug TEXT UNIQUE REFERENCES cards(slug));
        """)
        db.executemany("INSERT INTO topics VALUES (?,?)", [(k,encode(v)) for k,v in topics.items()])
        for k, c in cards.items():
            db.execute("INSERT INTO cards VALUES(?,?,?,?,0,?)", (k,c["title"],c["topic"],c["kind"],encode(c)))
            if "project_slug" in c:
                db.execute("INSERT INTO candidate_plan VALUES(?,?,?)", (c["project_slug"],c["planned_category"],k))
            db.execute("INSERT INTO lookup VALUES(?,?,?,?,?)", (k,c["title"]," ".join(c["aliases"]),
                        c["planned_category"] or c["topic"]," ".join([c.get("meaning",""), *c.get("scenes",[]),c.get("question","")])))
        db.commit()
        (OUT / "editor.sqlite").write_bytes(db.serialize())


def main():
    records = references()
    cards, topics, held = assemble(records)
    extra = optional_index(cards)
    OUT.mkdir(exist_ok=True)
    featured = [c for c in cards.values() if c["kind"] == "individual"]
    project = [cards[candidates.key(r)] for r in planned()]
    candidates.export_plan(project, write, table, encode)
    write("cards.jsonl", "".join(encode(c)+"\n" for c in cards.values()))
    write("topics.json", encode(topics))
    write("optional-noctely.json", encode(extra))
    table("held.csv", [["slug","source_ids","state","reason","publishable"], *held])
    progress = [["project_slug","label","category","normalized","state","topic","publishable"]]
    for row in planned():
        k = candidates.key(row)
        card = cards[k]
        progress.append([row[name] for name in progress[0][:3]] + [k, card["kind"], card["planned_category"], 0])
    table("plan-coverage.csv", progress)
    table("individual.csv", [["title","meaning","scene_1","scene_2","scene_3","question","related","origin","publishable"],
        *[[c["title"],c["meaning"],*c["scenes"],*([""]*(3-len(c["scenes"]))),c["question"],
           ", ".join(c["related"]),c["origin"],0] for c in featured]])
    make_database(cards, topics)
    stats = dict(inventory=len(records), supplements=len(cards.keys()-records.keys()),
                 individual=len(featured), project_copy=len(RELATED), candidates=len(project),
                 topic_only=len(cards)-len(featured), topics=len(topics), held=len(held),
                 optional_links=len(extra["links"]), published=0)
    write("stats.json", encode(stats))
    payload = encode(dict(cards=cards, topics=topics, extra=extra, stats=stats)).replace("<", r"\u003c")
    write("browse.html", (HERE/"viewer.html").read_text("utf8").replace("@@DATA@@",payload))
    for item in ("CC0-1.0.txt","miller-license.txt","CC-BY-4.0.txt"):
        (OUT/item).write_bytes((RAW/item).read_bytes())
    write("README.md", (HERE/"README.md").read_text("utf8"))
    # Explicit allowlist excludes held vocabulary, private data and supplier text.
    with zipfile.ZipFile(BASE/"modern-editorial.zip","w",zipfile.ZIP_DEFLATED) as bundle:
        for name in ("README.md","browse.html","cards.jsonl","topics.json","individual.csv","editor.sqlite",
                     "plan-coverage.csv","plan-500.csv","plan-500.jsonl",
                     "optional-noctely.json","stats.json","CC0-1.0.txt","miller-license.txt","CC-BY-4.0.txt"):
            bundle.write(OUT/name,name)
    print(encode(stats))


if __name__ == "__main__":
    main()
