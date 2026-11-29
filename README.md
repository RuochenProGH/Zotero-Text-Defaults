# Zotero Text Defaults

Choose a persistent default font size for **Add Text** annotations placed
directly on PDF pages. The initial default is **10**.

## Install

Requires **Zotero 10.0.8 through 10.0.x**.

1. Download `zotero-text-defaults-1.1.1.xpi` from the
   [latest release](https://github.com/RuochenProGH/Zotero-Text-Defaults/releases/latest).
2. In Zotero, open **Tools > Plugins**.
3. Click the gear menu and choose **Install Plugin From File...**.
4. Select the downloaded `.xpi` and accept the installation prompt.

Install the `.xpi` release asset in Zotero's **Plugins** window, not a browser.
GitHub's **Source code (zip)** download is not an installable plugin.

To update an existing installation, install the newer `.xpi` the same way.
Version 1.1.1 replaces the earlier **PDF Text Defaults** / **PDF Text Size 10**
extension in place. Versions 1.1.0 and earlier lack required installation
metadata; use 1.1.1 or newer.

## Change the default

Open **Edit > Settings > Zotero Text Defaults** on Windows, then choose
**Default font size**. On other platforms, open Zotero's Settings window and
select the same pane. Changes save automatically and survive restarts.

Available sizes match Zotero's text tool: **6, 8, 10, 12, 14, 18, 24, 36, 48,
64, 72, 96, 144, 192**. Select **10 (initial default)** to restore the initial
setting.

## How it behaves

- Opening a PDF prepares its Add Text tool with your saved size. Nothing on the
  page is resized.
- Clicking **Add Text** and creating an annotation uses that prepared size.
- A manual tool-size change stays in effect for that reader session. The plugin
  does **not** reset the size on every Add Text click.
- Changing the default in Settings updates the tool in all open PDFs, including
  those with a manual size override, for annotations created afterwards.
- Existing annotations, the PDF's original text, and the note editor keep their
  sizes. Other annotation tools are unaffected.

Disable or remove the extension through **Tools > Plugins**. It restores each
open reader's previous tool size if the current size still matches the default
it applied. A later manual choice of a different size is preserved. Reopening
a PDF after removal uses Zotero's built-in default.

## Privacy

The extension collects no telemetry and does not
read or write the library database or modify Zotero installation files. It
changes the in-memory PDF text tool and stores one local preference:
`extensions.zotero.pdfTextSize.defaultSize`. That preference is retained when
the extension is disabled or removed.

Zotero's plugin updater may fetch public update metadata and release packages
from this project's GitHub repository. The plugin does not send library data.

## Compatibility and testing

The integration was checked against Zotero 10.0.8's reader implementation. It
uses the toolbar event and internal reader tool state; future Zotero versions
may require an update. Versions outside the declared range are not supported.

Fourteen behavioral checks and three packaging checks pass. Version 1.1.1 was
also tested in a disposable Zotero 10.0.8 application/profile with a synthetic
PDF: real plugin installation, Settings interaction, Add Text annotation
creation, existing annotation preservation, manual size changes,
disable/re-enable, and restart persistence all passed. See [TESTING.md](TESTING.md).

## Development

No third-party build or test dependencies are required. Use Python 3 and Node.js
18 or newer:

```sh
node tests/run.cjs
python tests/package_test.py
python build.py
```

The build produces `dist/zotero-text-defaults-1.1.1.xpi`. It includes only the
runtime files and license listed in `build.py`, with fixed ZIP metadata for
reproducibility. The build also generates `updates.json` with the release URL,
compatibility range, and package SHA-256. Build output, isolated test profiles,
and local configuration files are excluded from Git.

See Zotero's [plugin development documentation](https://www.zotero.org/support/dev/zotero_7_for_developers)
for the lifecycle and preference-pane APIs.

## License

This project is dedicated to the public domain under **CC0 1.0 Universal
(CC0-1.0)**. See [LICENSE](LICENSE) for the full legal text and the
[CC0 summary](https://creativecommons.org/publicdomain/zero/1.0/) for an overview.
