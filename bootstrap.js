/* global Zotero */
"use strict";

const DEFAULT_TEXT_SIZE = 10;
const SIZE_PREFERENCE = "extensions.zotero.pdfTextSize.defaultSize";
const SUPPORTED_SIZES = [6, 8, 10, 12, 14, 18, 24, 36, 48, 64, 72, 96, 144, 192];
let session = null;

function getDefaultSize() {
  const size = Number(Zotero.Prefs.get(SIZE_PREFERENCE, true));
  return SUPPORTED_SIZES.includes(size) ? size : DEFAULT_TEXT_SIZE;
}

function reportError(error) {
  Zotero.logError(error);
}

function refreshActiveTextTool(internal) {
  if (internal._state.tool === internal._tools.text) {
    // In Zotero 10.0.8 the views share this tool object. Refresh the UI without
    // switching tools or clearing selected annotations (setTool does both).
    // No arguments are needed: _updateState spreads an optional state object.
    internal._updateState();
  }
}

async function initializeReader(reader, current, force = false) {
  if (!current.active || reader.type !== "pdf" || current.pending.has(reader)) {
    return;
  }
  current.pending.add(reader);
  try {
    // Toolbar rendering can happen before _internalReader has been assigned.
    await reader._initPromise;
    if (!current.active || reader._isUninitialized || reader._isTabClosed) {
      return;
    }
    const internal = reader._internalReader;
    let record = current.records.get(reader);
    if (record && record.internal === internal && !force) {
      return;
    }
    const tool = internal?._tools?.text;
    if (!tool || !Number.isFinite(tool.size) || !internal._state
        || typeof internal._updateState !== "function") {
      throw new Error("Zotero Text Defaults: unsupported Zotero reader internals");
    }
    if (!record || record.internal !== internal) {
      record = { internal, previousSize: tool.size };
      current.records.set(reader, record);
    }
    record.appliedSize = current.size;
    tool.size = current.size;
    refreshActiveTextTool(internal);
  }
  catch (error) {
    if (current.active && !reader._isUninitialized && !reader._isTabClosed) {
      reportError(error);
    }
  }
  finally {
    current.pending.delete(reader);
  }
}

function startup({ id }) {
  if (session) return;
  const current = {
    active: true,
    // Weak collections allow closed PDF tabs/windows to be garbage-collected.
    records: new WeakMap(),
    pending: new WeakSet(),
    handler: null,
    size: getDefaultSize(),
    preferenceObserver: null,
    paneID: null
  };
  session = current;
  current.preferenceObserver = Zotero.Prefs.registerObserver(SIZE_PREFERENCE, () => {
    if (!current.active) return;
    const size = getDefaultSize();
    if (size === current.size) return;
    current.size = size;
    // An explicit settings change applies to future annotations in open PDFs.
    for (const reader of Zotero.Reader._readers) {
      void initializeReader(reader, current, true);
    }
  }, true);
  // Zotero loads and saves the pane's bound field and removes the pane on
  // plugin shutdown. Handle a registration finishing after shutdown as well.
  void Zotero.PreferencePanes.register({
    pluginID: id,
    id: "pdf-text-defaults-preferences",
    label: "Zotero Text Defaults",
    src: "preferences.xhtml",
    image: "chrome://zotero/skin/20/universal/cog.svg"
  }).then(paneID => {
    if (current.active) current.paneID = paneID;
    else Zotero.PreferencePanes.unregister(paneID);
  }).catch(reportError);
  current.handler = ({ reader }) => { void initializeReader(reader, current); };
  Zotero.Reader.registerEventListener("renderToolbar", current.handler, id);
  // Also handle PDF tabs/windows already open when the extension is enabled.
  for (const reader of Zotero.Reader._readers) {
    void initializeReader(reader, current);
  }
}

function shutdown() {
  const current = session;
  if (!current) return;
  session = null;
  current.active = false;
  Zotero.Prefs.unregisterObserver(current.preferenceObserver);
  if (current.paneID) Zotero.PreferencePanes.unregister(current.paneID);
  Zotero.Reader.unregisterEventListener("renderToolbar", current.handler);
  for (const reader of Zotero.Reader._readers) {
    try {
      if (reader._isUninitialized || reader._isTabClosed) continue;
      const record = current.records.get(reader);
      if (!record || reader._internalReader !== record.internal) continue;
      const internal = record.internal;
      // Preserve any subsequent manual choice. Never edit saved annotations.
      if (internal._tools.text.size === record.appliedSize) {
        internal._tools.text.size = record.previousSize;
        refreshActiveTextTool(internal);
      }
    }
    catch (error) {
      reportError(error);
    }
  }
}

function install() {}
function uninstall() {}
