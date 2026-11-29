"""Build the installable XPI using only the Python standard library."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
output = root / "dist" / f"pdf-text-defaults-{manifest['version']}.xpi"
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
print(output.relative_to(root))
