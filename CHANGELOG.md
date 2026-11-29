# Changelog

## 1.1.1

- Fix installation in Zotero's Plugins window by adding the required
  `applications.zotero.update_url` manifest field.
- Publish update metadata with the XPI checksum and compatibility range.
- Rename the plugin to **Zotero Text Defaults** and the repository to
  **Zotero-Text-Defaults**, preserving the extension ID and saved preference.
- Add packaging regression checks for required manifest fields and update data.
- Verify installation, Settings, PDF annotation creation, and restart persistence
  in an isolated Zotero 10.0.8 instance.

## 1.1.0

- Add a saved default font-size control under Settings > PDF Text Defaults.
- Apply settings changes to future text annotations in open PDF readers.
- Preserve manual size adjustments during a reader session.
- Clean up event listeners, settings observers, and tool defaults on disable.
- Target Zotero 10.0.8 through 10.0.x.
- Publish under CC0 1.0 Universal.

First public release. Automated tests pass; live Zotero UI testing is pending.

## 1.0.0

- Initial local version with a fixed default text size of 10.
