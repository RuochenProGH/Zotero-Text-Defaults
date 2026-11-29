# Release validation

## Version 1.1.1

Tested on Windows with Zotero 10.0.8, using a disposable application copy,
separate profile, separate data directory, and a generated one-page PDF.
The normal Zotero profile and library were not used.

The disposable copy loads a local test entry point; the add-on installer and
PDF reader implementations are unchanged. UI interactions run headlessly.
Temporary application files, profiles, logs, and result files are excluded
from this repository and from release packages.

| Check | Result |
| --- | --- |
| Reproduce 1.1.0 installation | Rejected with error -3: `applications.zotero.update_url not provided` |
| Install 1.1.1 through Zotero's AddonManager | Accepted; compatible and active |
| Load Settings > Zotero Text Defaults | Size dropdown appears with initial value 10 |
| Change the actual Settings dropdown to 12 | Saved preference and open reader tool become 12 |
| Click Add Text and send native mouse input to the PDF page | Creates a text annotation with font size 12 |
| Change the default after creating an annotation | Existing annotation stays at size 12 |
| Manually set tool size to 18, switch away, and return | Manual size remains 18 |
| Disable the plugin | Manual size preserved and Settings pane removed |
| Re-enable the plugin | Saved default of 12 applied |
| Restart Zotero without reinstalling | Plugin remains active; saved default is 12 |
| Open a new PDF and activate Add Text after restart | Text tool starts at 12 |

Also passed:

- 14 behavioral checks in `tests/behavior.js` (executed in V8).
- 3 Python packaging checks: missing required update URL, package/update metadata
  consistency, and reproducible ZIP output.

The native tests cover this Zotero version and platform. Other versions and
platforms have not been tested.

## Repeatable checks

```sh
node tests/run.cjs
python tests/package_test.py
python build.py
```

For a manual installation check, use a separate Zotero profile and data directory,
install the XPI through **Tools > Plugins**, open a sample PDF, and repeat the
Settings, Add Text, disable/re-enable, and restart steps above.
