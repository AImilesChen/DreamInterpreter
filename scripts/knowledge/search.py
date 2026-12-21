"""Local, read-only search. It deliberately cannot read the review catalog."""
import argparse
import json
import sqlite3
from pathlib import Path

from terms import key, slug

HERE = Path(__file__).resolve().parent
DB = HERE / "dreams.sqlite"
if not DB.exists():
    DB = HERE.parents[1] / ".dream-data/knowledge/dreams.sqlite"


def search(db, text, limit=5):
    term = key(text)
    if not term:
        return []
    limit = max(1, min(int(limit), 25))
    matches = {}
    def collect(code, how):
        if code and code not in matches and len(matches) < limit:
            matches[code] = how

    for row in db.execute("SELECT symbol FROM aliases WHERE term=? OR symbol=? ORDER BY symbol",
                          (term, slug(term))):
        code = row[0]
        if db.execute("SELECT 1 FROM lookup WHERE slug=?", (code,)).fetchone():
            collect(code, "headword")
        else:
            for x in db.execute("SELECT target FROM links JOIN entries ON entries.id=links.entry_id WHERE symbol=?", (code,)):
                collect(x[0], "cross-reference from " + code)
    for x in db.execute("SELECT DISTINCT symbol FROM aliases WHERE term LIKE ? ORDER BY symbol LIMIT ?",
                        (term+"%",limit)):
        if db.execute("SELECT 1 FROM lookup WHERE slug=?", (x[0],)).fetchone():
            collect(x[0], "prefix")
    for row in db.execute("SELECT slug FROM lookup WHERE lookup MATCH ? ORDER BY bm25(lookup,0,12,6,1),slug LIMIT ?",
                          ('"'+term+'"',limit)):
        collect(row[0], "text")
    return [dict(match=how, slug=code, passages=[dict(p) for p in db.execute(
        "SELECT * FROM reference WHERE slug=? ORDER BY original_title,CAST(substr(id,instr(id,'#')+1) AS INTEGER)", (code,))])
        for code, how in matches.items()]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query")
    parser.add_argument("--limit", type=int, default=3)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    conn = sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    found = search(conn, args.query, args.limit)
    conn.close()
    if args.json:
        print(json.dumps(found, ensure_ascii=False))
    else:
        print("Historical sources only. Editorial review required.")
        for item in found:
            first = item["passages"][0]
            print(f"{first['title']} · {item['match']} · {len(item['passages'])} passages")
            print(f"  {first['id']} · page {first['page'] or 'unknown'} · {first['license']}")
            print("  "+first["body"][:180])
