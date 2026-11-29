"""Build the installable XPI using only the Python standard library."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
application = manifest.get("applications", {}).get("zotero", {})
for key in ("id", "update_url", "strict_min_version", "strict_max_version"):
    if not application.get(key):
        raise ValueError(f"Missing required applications.zotero.{key}")
if not application["update_url"].startswith("https://"):
    raise ValueError("The plugin update URL must use HTTPS")
output = root / "dist" / f"zotero-text-defaults-{manifest['version']}.xpi"
output.parent.mkdir(exist_ok=True)
files = ("manifest.json", "bootstrap.js", "prefs.js", "preferences.xhtml", "LICENSE")
with ZipFile(output, "w", ZIP_DEFLATED) as archive:
    for name in files:
        entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        entry.compress_type = ZIP_DEFLATED
        data = (root / name).read_text(encoding="utf-8").replace("\r\n", "\n")
        archive.writestr(entry, data.encode("utf-8"))
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert set(archive.namelist()) == set(files)
updates = {"addons": {application["id"]: {"updates": [{
    "version": manifest["version"],
    "update_link": (
        "https://github.com/RuochenProGH/Zotero-Text-Defaults/releases/download/"
        f"v{manifest['version']}/{output.name}"
    ),
    "update_hash": "sha256:" + hashlib.sha256(output.read_bytes()).hexdigest(),
    "applications": {"zotero": {
        "strict_min_version": application["strict_min_version"],
        "strict_max_version": application["strict_max_version"],
    }},
}]}}}
(root / "updates.json").write_text(json.dumps(updates, indent=2) + "\n", encoding="utf-8")
print(output.relative_to(root))
