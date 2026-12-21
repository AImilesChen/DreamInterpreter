"""Regression checks for the internal edition. Requires no credentials."""
import csv
import json
import re
import sqlite3
import zipfile
from collections import Counter, defaultdict
from itertools import combinations
import plan as candidate_source
from build import BASE, OUT, references, optional_index, RELATED, planned

if not __debug__:
    raise RuntimeError("Assertions required")


def read(name):
    return (OUT / name).read_text("utf-8-sig")


def check_candidates(by_slug):
    expected = planned()
    candidate_source.check_inventory(expected)
    rows = [json.loads(t) for t in read("plan-500.jsonl").splitlines()]
    sheet = list(csv.DictReader(read("plan-500.csv").splitlines()))
    assert len(rows) == len(sheet) == 500
    index = {r["slug"]:r for r in rows}
    assert len(index) == 500
    assert Counter(r["category"] for r in rows)==dict.fromkeys(candidate_source.CATEGORIES,25)
    assert Counter(r["origin"] for r in rows)=={"candidate-draft":456,"original-draft":34,"project-plan":10}
    assert len({r["canonical_path"] for r in rows})==500
    assert len({r["title"].casefold() for r in rows})==500
    assert len({r["seo"]["description"].casefold() for r in rows})==500
    owners = {}
    sequences = defaultdict(set)
    bodies = []
    all_text = []
    links = Counter()
    for r, original, line in zip(rows, expected, sheet, strict=True):
        slug = r["slug"]
        internal = by_slug[candidate_source.key(original)]
        assert slug==original["project_slug"]==internal["project_slug"]==line["slug"]
        assert line["category"]==r["category"]==original["category"]
        assert r["canonical_path"]=="/dream-dictionary/"+slug
        assert r["publishable"] is False and r["review"]=="needs_review" and line["publishable"]=="0"
        assert len(r["scenes"])==2 and r["question"].endswith("?")
        assert [line["scene_1"],line["scene_2"]]==r["scenes"]
        assert line["seo_title"]==r["seo"]["title"] and line["seo_description"]==r["seo"]["description"]
        assert internal["seo"]==r["seo"] and internal["scenes"]==r["scenes"]
        assert r["seo"]["description"] != r["meaning"]
        assert r["seo"]["description"].endswith((".","?")) and len(r["seo"]["description"]) <= 160
        assert line["related"].split(" | ")==r["related"] and line["aliases"].split(" | ")==r["aliases"]
        for name in ("title","meaning","question","origin"):
            assert r[name]==line[name]==internal[name]
        assert original["label"] in r["aliases"]
        for term in r["aliases"]:
            assert owners.setdefault(term,slug)==slug, term
        assert 2<=len(r["related"])<=6 and set(r["related"])<=index.keys()-{slug}
        assert r["related"]==[by_slug[k]["project_slug"] for k in internal["related"]]
        links.update(r["related"])
        parts = [r["meaning"],*r["scenes"],r["question"]]
        assert all(p and p==p.strip() and p[-1] in '.?!' for p in parts), slug
        all_text.extend(p.lower() for p in parts)
        words = re.findall(r"[a-z']+"," ".join(parts).lower())
        assert len(words)>=34 and min(len(s.split()) for s in r["scenes"])>=10,slug
        assert not re.search(r"\b(guarantees?|definitely means|always means|predicts|proves you|you must|you will)\b",
                             " ".join(parts+[r["seo"]["description"]]),re.I),slug
        grams = set(zip(words, words[1:], words[2:], words[3:]))
        for gram in grams:
            sequences[gram].add(len(bodies))
        bodies.append(grams)
    assert links.keys()==index.keys(), index.keys()-links.keys()
    assert len(set(all_text))==2000
    assert index["nails"]["source_ids"]==["miller:finger-nails"]
    assert index["knife"]["source_ids"]==[] and index["knife"]["title"]=="Table Knife"
    # Inverted index counts all pairs with a nonzero 4-gram overlap.
    shared = Counter(pair for ids in sequences.values() for pair in combinations(sorted(ids),2))
    top = max((n/(len(bodies[i])+len(bodies[j])-n) for (i,j),n in shared.items()),default=0)
    assert top<0.40, top
    print(f"500 candidates, 20 categories, 2000 unique fields, {sum(links.values())} links, "
          f"0 isolated, max four-word Jaccard {top:.3f}")


def check():
    src = references()
    cards = [json.loads(x) for x in read("cards.jsonl").splitlines()]
    by_slug = {x["slug"]:x for x in cards}
    held = list(csv.DictReader(read("held.csv").splitlines()))
    blocked = {x["slug"] for x in held}
    topics = json.loads(read("topics.json"))
    check_candidates(by_slug)
    assert len(cards) == len(by_slug) == 2193 and len(blocked) == len(held) == 241
    assert blocked.isdisjoint(by_slug) and blocked == src.keys() - by_slug.keys()
    supplements = by_slug.keys() - src.keys()
    plan = list(csv.DictReader(read("plan-coverage.csv").splitlines()))
    assert len(plan) == len({r["normalized"] for r in plan}) == 500
    assert len(supplements) == 179 and supplements <= {r["normalized"] for r in plan if r["state"]=="individual"}
    assert all(r["state"]=="individual" and r["publishable"]=="0" for r in plan)
    assert len(topics) == 104 and set(topics) == {x["topic"] for x in cards if x["topic"]}
    assert all(k not in by_slug for k in ("suicide","abuse","cancer","rape"))
    assert all(x["publishable"] == "0" for x in held)
    individual = []
    for c in cards:
        k = c["slug"]
        assert c["publishable"] is False and c["review"] == "needs_review"
        entries = src[k]["entries"] if k in src else []
        assert c["source_ids"] == [e["id"] for e in entries]
        assert c["source_flags"] == sorted({f for e in entries for f in e["flags"]})
        assert c["related"] and set(c["related"]) <= by_slug.keys() - {k}
        assert len(set(c["related"])) == len(c["related"])
        if c["kind"] == "individual":
            if "project_slug" not in c:
                assert c["origin"] == ("project-copy" if k in RELATED else "original-draft")
            assert c["seo"]["title"].startswith(c["title"])
            assert 50 < len(c["seo"]["description"]) <= 160
            individual.append(c)
        else:
            assert c["kind"] == "topic_only"
            assert not {"seo","meaning","question","scenes"} & c.keys()
    assert len(individual) == 516 and len(set(c["meaning"] for c in individual)) == 516
    assert len(list(csv.DictReader(read("individual.csv").splitlines()))) == 516
    texts = []
    for t in individual + list(topics.values()):
        assert len(t["scenes"]) in (2,3) and t["question"].endswith("?")
        texts.extend([t["meaning"], *t["scenes"], t["question"]])
    joined = " ".join(texts).lower()
    assert not re.search(r"\b(foretells?|omens?|augurs?|portends?|denotes?|signifies|diagnoses|destined|guaranteed|you will)\b", joined)
    assert not any(p["body"].lower() in joined for r in src.values() for e in r["entries"]
                   for p in e["paragraphs"] if len(p["body"]) > 36)
    extra = json.loads(read("optional-noctely.json"))
    assert extra == optional_index(by_slug) and len(extra["links"]) == 38
    assert "noctely" not in (read("topics.json")+read("cards.jsonl")).lower()
    page_data = json.loads(read("browse.html").split('id="data" type="application/json">')[1].split("</script>")[0])
    assert page_data["cards"] == by_slug and page_data["topics"] == topics and page_data["extra"] == extra
    with sqlite3.connect((OUT/"editor.sqlite").as_uri()+"?mode=ro",uri=True) as db:
        assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert {k:json.loads(v) for k,v in db.execute("SELECT slug,content FROM cards")} == by_slug
        assert db.execute("SELECT count(*),sum(publishable) FROM cards").fetchone() == (2193,0)
        assert dict(db.execute("SELECT project_slug,card_slug FROM candidate_plan")) == {
            r["project_slug"]:r["normalized"] for r in plan}
        for alias,slug in [("keys","key"),("snakes","snake"),("tooth","teeth")]:
            assert (slug,) in db.execute("SELECT slug FROM lookup WHERE lookup MATCH ?",("aliases:"+alias,)).fetchall()
    with zipfile.ZipFile(BASE/"modern-editorial.zip") as z:
        assert not z.testzip()
        assert set(z.namelist()) == {"README.md","browse.html","cards.jsonl","topics.json","editor.sqlite",
            "plan-coverage.csv","plan-500.csv","plan-500.jsonl",
            "individual.csv","stats.json","CC0-1.0.txt","miller-license.txt","CC-BY-4.0.txt","optional-noctely.json"}
        for name in z.namelist():
            assert z.read(name) == (OUT/name).read_bytes()
    print("PASS coverage, copy separation, links, source flags, licensing, FTS, preview data and ZIP")


if __name__ == "__main__":
    check()
