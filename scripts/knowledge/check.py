"""Offline acceptance tests for the pinned release."""
import csv
import json
import sqlite3
import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from build import DATA, build, verify
from search import search
from terms import slug


class KnowledgeTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect((DATA/"dreams.sqlite").as_uri()+"?mode=ro",uri=True)
        self.db.row_factory = sqlite3.Row
        self.addCleanup(self.db.close)
        self.q = lambda sql: self.db.execute(sql).fetchone()[0]

    def test_integrity(self):
        verify()
        self.assertEqual(self.q("PRAGMA integrity_check"), "ok")
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertEqual(self.q("SELECT count(*) FROM entries"),2261)
        self.assertEqual(self.q("SELECT count(*) FROM reference"),5126)
        self.assertEqual(self.q("SELECT count(DISTINCT sha256) FROM passages"),5126)
        self.assertEqual(self.q("SELECT count(*) FROM lookup"),2255)
        self.assertEqual(self.q("SELECT count(*) FROM editorial_topics"),500)

    def test_scope(self):
        self.assertEqual(self.q("SELECT count(*) FROM sources"),1)
        self.assertEqual(self.q("SELECT count(*) FROM reference WHERE publishable=1 OR source!='miller' OR license!='CC0-1.0'"),0)
        self.assertEqual(self.q("SELECT count(*) FROM entries WHERE source!='miller'"),0)
        with sqlite3.connect((DATA/"review.sqlite").as_uri()+"?mode=ro",uri=True) as other:
            self.addCleanup(other.close)
            self.assertEqual(other.execute("SELECT count(*) FROM records").fetchone()[0],5326)
            self.assertEqual(other.execute("SELECT count(*) FROM records WHERE kind='held_summary'").fetchone()[0],985)
            self.assertEqual(other.execute("SELECT count(*) FROM records WHERE kind='index_only' AND summary IS NULL").fetchone()[0],2080)
            self.assertEqual(other.execute("SELECT sum(records) FROM catalog").fetchone()[0],5326)
            self.assertEqual(other.execute("SELECT count(*) FROM catalog").fetchone()[0],4492)

    def test_search(self):
        for query,expected in [("  SnAkEs  ","snake"),("tooth","teeth"),("spider-web","spider-web"),
                               ("mice","mouse"),("corns","corns"),("corn","corn"),("BARREL","cask"),
                               ("Cords","rope"),("Baby Carriages","baby-carriage"),("bird’s nest","birds-nest")]:
            self.assertEqual(search(self.db,query,1)[0]["slug"],expected)
        self.assertEqual(search(self.db,'"" -- '),[])
        self.assertNotEqual(slug("Lime"),slug("Limes"))
        self.assertNotEqual(slug("Black Snake"),slug("Snake"))
        self.assertNotEqual(slug("Flying"),slug("Fly"))
        self.assertEqual(slug("Giving Birth Dream"),slug("giving birth"))
        self.assertEqual(self.q("SELECT count(*) FROM entries WHERE symbol='mouse'"),2)
        self.assertEqual(self.q("SELECT count(*) FROM aliases WHERE term IN (SELECT term FROM aliases GROUP BY term HAVING count(*)>1)"),0)

    def test_export(self):
        rows=[json.loads(line) for line in (DATA/"references.jsonl").read_text("utf-8").splitlines()]
        self.assertEqual(len({r["slug"] for r in rows}),2255)
        self.assertTrue(all(not r["publishable"] and r["source"]=="miller" for r in rows))
        self.assertEqual(sum(len(e["paragraphs"]) for r in rows for e in r["entries"]),5126)
        with (DATA/"topic-coverage.csv").open(encoding="utf-8-sig",newline="") as f:
            self.assertEqual(len(list(csv.DictReader(f))),500)

    def test_rebuild(self):
        with TemporaryDirectory(dir=DATA) as t:
            build(Path(t))
            for p in Path(t).iterdir():
                self.assertTrue(p.read_bytes()==(DATA/p.name).read_bytes(),p.name)


if __name__=="__main__":
    unittest.main()
