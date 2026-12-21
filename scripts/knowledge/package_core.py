"""Package only the checked historical references, never the review queue."""
import hashlib
import json
from zipfile import ZIP_DEFLATED, ZipFile

from build import DATA, HERE, MANIFEST, verify

verify()
files = {name: DATA/name for name in [
    "browse.html", "dreams.sqlite", "references.jsonl", "dictionary.csv", "unresolved.csv",
    "raw/miller-license.txt", "raw/miller.jsonl", "raw/miller.md", "raw/CC0-1.0.txt"
]}
files.update({name: HERE/name for name in ["search.py", "terms.py", "README.md"]})
manifest = {
    "source_version": MANIFEST["versions"]["miller"],
    "retrieved": MANIFEST["retrieved"],
    "sources": {k:v for k,v in MANIFEST["files"].items() if "raw/"+k in files},
    "sha256": {name:hashlib.sha256(path.read_bytes()).hexdigest() for name,path in files.items()}
}
target = DATA / "dream-knowledge-core.zip"
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for name,path in files.items():
        archive.write(path,name)
    archive.writestr("core-manifest.json",json.dumps(manifest,indent=2))
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert all(hashlib.sha256(archive.read(n)).hexdigest()==v for n,v in manifest["sha256"].items())
print(target, target.stat().st_size, "bytes")
