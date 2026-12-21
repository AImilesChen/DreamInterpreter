"""Build local dream lexicons without reading any private journals or contacting providers."""
import csv
import hashlib
import json
import shutil
import sqlite3
import uuid
import subprocess
from collections import Counter, defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

from terms import FORMS, clean, flags, key, slug, title

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DATA = ROOT / ".dream-data" / "knowledge"
RAW = DATA / "raw"
MANIFEST = json.loads((HERE / "sources.json").read_text("utf-8"))
SOURCES = {
    "miller": ("CC0-1.0", "historical_reference",
               "Gustavus Hindman Miller, Ten Thousand Dreams Interpreted (1901). Structured by siteboss777-lgtm.",
               "https://github.com/siteboss777-lgtm/miller-dream-dictionary",
               "https://creativecommons.org/publicdomain/zero/1.0/", "miller.jsonl"),
    "atlas": ("CC-BY-4.0", "index_only", "Dreams Atlas. Normalized glossary index, no definitions supplied.",
              "https://dreamsatlas.com/dictionary/", "https://creativecommons.org/licenses/by/4.0/", "atlas.jsonl"),
    "heart": ("custom", "hold", "HeartYearning Dream Symbols Dataset. Link required for commercial use.",
              "https://tool.heartyearning.com", "https://github.com/ljt-one/dream-symbols-dataset/blob/"
              + MANIFEST["versions"]["heart"] + "/README.md#license", "heart.json")
}


def verify():
    for filename, meta in MANIFEST["files"].items():
        if hashlib.sha256((RAW / filename).read_bytes()).hexdigest() != meta["sha256"]:
            raise ValueError("Changed input. Check license and version before updating sources.json: " + filename)
    if "CC0 1.0 Universal" not in (RAW / "miller-license.txt").read_text("utf-8"):
        raise ValueError("Missing CC0 notice")


def read_rows():
    def lines(path):
        return [json.loads(line) for line in (RAW / path).read_text("utf-8-sig").splitlines()]
    miller = lines("miller.jsonl")
    atlas = lines("atlas.jsonl")
    heart = json.loads((RAW / "heart.json").read_text("utf-8"))
    with (RAW / "atlas.csv").open(encoding="utf-8-sig", newline="") as f:
        csv_rows = list(csv.DictReader(f))
    if [(r["symbol"], r["canonicalUrl"]) for r in csv_rows] != [(r["symbol"], r["canonicalUrl"]) for r in atlas]:
        raise ValueError("Atlas exports differ")
    if any(r["shortDefinition"].strip() or r["synonyms"] for r in atlas + csv_rows):
        raise ValueError("Reassess Atlas scope before using newly supplied definitions")
    if any(r["text"] != "\n\n".join(r["paragraphs"]) or len(r["paragraphs"]) != r["paragraph_count"] for r in miller):
        raise ValueError("Miller paragraph mismatch")
    if not all(clean(r["summary"]) for r in heart):
        raise ValueError("Empty summary")
    return miller, heart, atlas


def topics():
    # Export only the project's existing static candidate list.
    js = "import('./backend/editorial.mjs').then(({candidates})=>process.stdout.write(JSON.stringify(candidates)))"
    return json.loads(subprocess.check_output(["node", "-e", js], cwd=ROOT))


def csv_file(path, columns, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(columns)
        for row in rows:
            writer.writerow(["'" + s if isinstance(s, str) and s.startswith(("=", "+", "-", "@")) else s for s in row])


def database(path, sources):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.executescript("""
        PRAGMA foreign_keys=ON;
        PRAGMA user_version=1;
        CREATE TABLE sources(id TEXT PRIMARY KEY,license TEXT,scope TEXT,credit TEXT,website TEXT,
                             license_url TEXT,filename TEXT,sha256 TEXT,version TEXT,retrieved TEXT);
    """)
    for name in sources:
        meta = SOURCES[name]
        db.execute("INSERT INTO sources VALUES (?,?,?,?,?,?,?,?,?,?)", (
            name, *meta, MANIFEST["files"][meta[-1]]["sha256"], MANIFEST["versions"].get(name),
            MANIFEST["retrieved"]))
    return db


def finish(db):
    db.commit()
    if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or db.execute("PRAGMA foreign_key_check").fetchall():
        raise ValueError("Integrity check failed")
    db.close()


def build(out):
    verify()
    miller, heart, atlas = read_rows()
    candidates = topics()
    categories = {slug(r["label"]): r["category"] for r in candidates}
    # Match only the project's body topic, not unrelated uses of the word "arms".
    def topic_code(r):
        return "arm" if r["slug"] == "arms" and r["category"] == "Body" else slug(r["label"])
    for r in candidates:
        r["code"] = topic_code(r)
        categories[r["code"]] = r["category"]
    db = database(out / "dreams.sqlite", ["miller"])
    db.executescript("""
        CREATE TABLE symbols(slug TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT,
            review_state TEXT NOT NULL DEFAULT 'needs_review', publishable INTEGER NOT NULL DEFAULT 0 CHECK(publishable=0));
        CREATE TABLE entries(id TEXT PRIMARY KEY, symbol TEXT NOT NULL REFERENCES symbols, source TEXT REFERENCES sources,
            raw_line INTEGER UNIQUE, original_title TEXT, page INTEGER, notes TEXT, flags TEXT);
        CREATE TABLE passages(id TEXT PRIMARY KEY, entry_id TEXT REFERENCES entries, ordinal INTEGER,
            body TEXT NOT NULL CHECK(length(body)>0), sha256 TEXT NOT NULL UNIQUE, UNIQUE(entry_id,ordinal));
        CREATE TABLE aliases(term TEXT, symbol TEXT REFERENCES symbols, reason TEXT, PRIMARY KEY(term,symbol));
        CREATE TABLE links(entry_id TEXT REFERENCES entries, original_target TEXT, target TEXT REFERENCES symbols,
            PRIMARY KEY(entry_id,original_target));
        CREATE TABLE editorial_topics(slug TEXT PRIMARY KEY,label TEXT,category TEXT,match TEXT REFERENCES symbols);
        CREATE INDEX entry_by_symbol ON entries(symbol);
        CREATE INDEX alias_by_symbol ON aliases(symbol);
        CREATE VIRTUAL TABLE lookup USING fts5(slug UNINDEXED, title, aliases, body, tokenize='unicode61 remove_diacritics 2');
        CREATE VIEW reference AS SELECT s.slug,s.title,s.category,e.original_title,e.page,p.id,p.body,
            e.flags,e.source,l.license,l.credit,l.website,l.license_url,s.review_state,s.publishable
            FROM symbols s JOIN entries e ON e.symbol=s.slug JOIN passages p ON p.entry_id=e.id
            JOIN sources l ON l.id=e.source;
    """)
    groups = defaultdict(list)
    for i, r in enumerate(miller, 1):
        groups[slug(r["headword"])].append((i, r))
    if "" in groups:
        raise ValueError("Empty headword")
    aliases = defaultdict(dict)
    source_flags = Counter()
    for code, items in sorted(groups.items()):
        term = code.replace("-", " ")
        originals = [r["headword"] for i, r in items]
        display = next((x for x in originals if key(x) == term), title(term))
        db.execute("INSERT INTO symbols(slug,title,category) VALUES (?,?,?)", (code, display, categories.get(code)))
        aliases[code][term] = "canonical"
        for i, r in items:
            aliases[code].setdefault(key(r["headword"]), "headword")
            entry_id = "miller:" + r["id"]
            warnings = flags(r["headword"] + " " + r["text"])
            if not r["text"]:
                warnings.append("reference_only")
            source_flags.update(warnings)
            db.execute("INSERT INTO entries VALUES (?,?,?,?,?,?,?,?)", (
                entry_id, code, "miller", i, r["headword"], r["page"], json.dumps(r["notes"]), json.dumps(warnings)))
            for n, p in enumerate(r["paragraphs"], 1):
                body = clean(p.replace("{sic}", "").replace("{.}", "."))
                digest = hashlib.sha256(body.casefold().encode()).hexdigest()
                db.execute("INSERT INTO passages VALUES (?,?,?,?,?)", (f"{entry_id}#{n}", entry_id, n, body, digest))
    for variant, target in FORMS.items():
        code = slug(target)
        if code in groups:
            aliases[code].setdefault(variant, "variant")
    explicit = {"abandoned":"abandon", "beggars":"beggar", "coal mine":"colliery-or-coal-mine",
                "or fall":"fall", "cripple":"crippled", "lamed":"lame", "kill":"killing",
                "corpulent":"corpulence", "cornfields":"corn-and-corn-field", "bathing":"bath",
                "water puddle":"puddle"}
    for r in miller:
        for raw in r["see_also"]:
            dest = slug(raw)
            if dest not in groups:
                dest = explicit.get(key(raw))
            db.execute("INSERT OR IGNORE INTO links VALUES (?,?,?)",
                       ("miller:" + r["id"], raw, dest if dest in groups else None))
    documents = []
    for code in sorted(groups):
        db.executemany("INSERT INTO aliases VALUES (?,?,?)", ((t, code, why) for t, why in aliases[code].items()))
        item = dict(db.execute("SELECT * FROM symbols WHERE slug=?", (code,)).fetchone())
        item["aliases"] = sorted(aliases[code])
        item["source"] = "miller"
        item["license"] = "CC0-1.0"
        item["entries"] = []
        for entry in db.execute("SELECT * FROM entries WHERE symbol=? ORDER BY raw_line", (code,)):
            e = dict(entry)
            e["flags"], e["notes"] = json.loads(e["flags"]), json.loads(e["notes"])
            e["links"] = [dict(t) for t in db.execute("SELECT original_target,target FROM links WHERE entry_id=?", (e["id"],))]
            e["paragraphs"] = [dict(p) for p in db.execute(
                "SELECT id,body FROM passages WHERE entry_id=? ORDER BY ordinal", (e["id"],))]
            item["entries"].append(e)
        body = "\n".join(p["body"] for e in item["entries"] for p in e["paragraphs"])
        if body:
            db.execute("INSERT INTO lookup VALUES (?,?,?,?)", (code, item["title"], " | ".join(item["aliases"]), body))
            documents.append(item)
    for r in candidates:
        code = r["code"]
        db.execute("INSERT INTO editorial_topics VALUES (?,?,?,?)",
                   (r["slug"], r["label"], r["category"], code if code in groups else None))
    with (out / "references.jsonl").open("w", encoding="utf-8", newline="\n") as fp:
        for r in documents:
            fp.write(json.dumps(r, ensure_ascii=False) + "\n")
    csv_file(out / "dictionary.csv", ["slug","title","project_category","aliases","original_headwords","pages","passages","flags","source","license","status"], (
        (d["slug"],d["title"],d["category"]," | ".join(d["aliases"])," | ".join(e["original_title"] for e in d["entries"]),
         " | ".join(str(e["page"] or "") for e in d["entries"]),sum(len(e["paragraphs"]) for e in d["entries"]),
         " | ".join(sorted({v for e in d["entries"] for v in e["flags"]})),"miller","CC0-1.0","needs_review") for d in documents))
    csv_file(out / "unresolved.csv", ["entry","target"], db.execute(
        "SELECT entry_id,original_target FROM links WHERE target IS NULL ORDER BY entry_id"))
    counts = {t: db.execute("SELECT count(*) FROM " + t).fetchone()[0]
              for t in ["symbols","entries","passages","aliases","links","editorial_topics","lookup"]}
    counts["unresolved_links"] = db.execute("SELECT count(*) FROM links WHERE target IS NULL").fetchone()[0]
    counts["flags"] = dict(source_flags)
    finish(db)
    counts.update(review(out, miller, heart, atlas, candidates, {d["slug"] for d in documents}))
    (out / "statistics.json").write_text(json.dumps(counts,indent=2)+"\n", "utf-8")
    (out / "sources.json").write_bytes((HERE/"sources.json").read_bytes())
    browser(out, documents)
    return counts

def review(out, miller, heart, atlas, candidates, core):
    # This catalog is for research and gap analysis only. No path from here to the main FTS index.
    db = database(out / "review.sqlite", ["miller", "heart", "atlas"])
    db.executescript("""
        CREATE TABLE records(source TEXT REFERENCES sources, raw_line INTEGER, source_key TEXT, label TEXT,
            concept TEXT NOT NULL, kind TEXT, link TEXT, category TEXT, summary TEXT, flags TEXT,
            PRIMARY KEY(source,raw_line), CHECK(source='heart' OR summary IS NULL));
        CREATE INDEX records_by_concept ON records(concept);
        CREATE VIEW catalog AS SELECT concept, count(*) AS records,
            sum(kind='historical') AS historical, sum(kind='pointer') AS pointers,
            sum(kind='held_summary') AS held, sum(kind='index_only') AS empty_definitions
            FROM records GROUP BY concept;
    """)
    observed = defaultdict(list)
    by_source = {}
    for name, data, field in [("miller",miller,"headword"),("heart",heart,"keyword"),("atlas",atlas,"symbol")]:
        ids = set()
        for line, row in enumerate(data,1):
            label = clean(row[field])
            code = slug(label)
            if not code:
                raise ValueError("Blank key")
            ids.add(code)
            observed[code].append((name,line,label))
            if name == "miller":
                ext, url, kind = row["id"], SOURCES[name][3], "historical" if row["text"] else "pointer"
            elif name == "heart":
                ext, url, kind = row["slug"], row["url"], "held_summary"
            else:
                ext, url, kind = row["canonicalUrl"], row["canonicalUrl"], "index_only"
            summary = clean(row["summary"]) if name == "heart" else None
            alerts = flags(label+" "+(summary or ""))
            if row.get("category") in {"angel-numbers","crystals","zodiac"}:
                alerts.append("off_topic_review")
            db.execute("INSERT INTO records VALUES (?,?,?,?,?,?,?,?,?,?)", (
                name,line,ext,label,code,kind,url,row.get("category"),summary,json.dumps(alerts)))
        by_source[name] = len(ids)
    csv_file(out / "merges.csv", ["concept","count","provenance","original_labels"], (
        [k,len(v)," | ".join(f"{s}:{i}" for s,i,t in v)," | ".join(t for s,i,t in v)]
        for k,v in sorted(observed.items()) if len(v)>1))
    csv_file(out / "catalog.csv", ["concept","source_rows","core_rows","pointers","held_rows","index_only_rows"],
             db.execute("SELECT * FROM catalog ORDER BY concept"))
    summaries = {slug(r["keyword"]) for r in heart}
    indices = {slug(r["symbol"]) for r in atlas}
    coverage = Counter()
    report = []
    for t in candidates:
        code = t["code"]
        status = ("historical_reference" if code in core else "hold" if code in summaries
                  else "index_only" if code in indices else "no_match")
        coverage[status] += 1
        report.append([t["slug"],t["label"],t["category"],code,status,int(code in core),
                       int(code in summaries),int(code in indices)])
    csv_file(out / "topic-coverage.csv", ["project_slug","label","category","normalized","coverage",
             "has_core_text","has_held_summary","has_index_record"],report)
    finish(db)
    return dict(input_rows=len(miller)+len(heart)+len(atlas),concepts=len(observed),
                normalized_per_source=by_source,merged_groups=sum(len(v)>1 for v in observed.values()),
                collapsed=sum(len(v)-1 for v in observed.values()),
                atlas_empty=len(atlas),heart_on_hold=len(heart),heart_only=len(summaries-core),
                cross_source_overlap=len(core&summaries),core_or_hold=len(core|summaries),
                topics=dict(coverage))


def browser(out, documents):
    data = []
    for d in documents:
        data.append([d["title"],d["aliases"],d["category"],[
            [e["original_title"],e["page"],[p["body"] for p in e["paragraphs"]],
             [[t["original_target"],t["target"]] for t in e["links"]],e["flags"],e["id"]]
            for e in d["entries"]]])
    payload = json.dumps(data, ensure_ascii=False, separators=(",",":")).replace("<",r"\u003c")
    template = (HERE / "viewer.html").read_text("utf-8")
    (out / "browse.html").write_text(template.replace("__DATA__",payload),"utf-8")


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=DATA) as temp:
        stage = Path(temp)
        result = build(stage)
        for file in stage.iterdir():
            # Files moved from a private Windows temp directory keep its owner-only ACL.
            # Create the final bytes under the destination's inherited permissions.
            staged = DATA / (".build-" + uuid.uuid4().hex)
            shutil.copyfile(file, staged)
            staged.replace(DATA / file.name)
        print(json.dumps(result, indent=2))
