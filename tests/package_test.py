"""Regression checks for Zotero's XPI manifest and update metadata."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILES = {"manifest.json", "bootstrap.js", "prefs.js", "preferences.xhtml", "LICENSE"}


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in RUNTIME_FILES | {"build.py"}:
            shutil.copyfile(ROOT / name, self.root / name)

    def build(self):
        return subprocess.run(
            [sys.executable, str(self.root / "build.py")],
            cwd=self.root, text=True, capture_output=True,
        )

    def test_missing_update_url_is_rejected_before_packaging(self):
        path = self.root / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        del manifest["applications"]["zotero"]["update_url"]
        path.write_text(json.dumps(manifest), encoding="utf-8")
        result = self.build()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("applications.zotero.update_url", result.stderr)
        self.assertFalse((self.root / "dist").exists())

    def test_package_and_update_metadata_match(self):
        result = self.build()
        self.assertEqual(result.returncode, 0, result.stderr)
        archive = next((self.root / "dist").glob("*.xpi"))
        with ZipFile(archive) as package:
            self.assertEqual(set(package.namelist()), RUNTIME_FILES)
            self.assertIsNone(package.testzip())
            manifest = json.loads(package.read("manifest.json"))
            self.assertIn(b"CC0 1.0 Universal", package.read("LICENSE"))
            for entry in package.infolist():
                self.assertEqual(entry.date_time, (1980, 1, 1, 0, 0, 0))
                self.assertFalse(entry.extra or entry.comment)
        updates = json.loads((self.root / "updates.json").read_text(encoding="utf-8"))
        update = updates["addons"][manifest["applications"]["zotero"]["id"]]["updates"][0]
        self.assertEqual(update["version"], manifest["version"])
        self.assertEqual(update["update_hash"], "sha256:" + hashlib.sha256(archive.read_bytes()).hexdigest())
        self.assertTrue(update["update_link"].endswith("/" + archive.name))

    def test_build_is_reproducible(self):
        self.assertEqual(self.build().returncode, 0)
        archive = next((self.root / "dist").glob("*.xpi"))
        original = archive.read_bytes()
        self.assertEqual(self.build().returncode, 0)
        self.assertEqual(archive.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
