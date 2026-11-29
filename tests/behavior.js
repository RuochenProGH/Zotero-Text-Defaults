/* Portable: can run in Node.js or another JavaScript engine. */
async function runChecks(source) {
  const passed = [];
  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }
  const tick = async () => { await Promise.resolve(); await Promise.resolve(); };
  function reader(type = "pdf", active = "pointer") {
    const tools = {
      text: { type: "text", size: 14, color: "#ffd400" },
      pointer: { type: "pointer" },
      ink: { type: "ink", size: 2 }
    };
    const internal = {
      _tools: tools,
      _state: { tool: tools[active], selectedAnnotationIDs: ["existing"] },
      refreshes: 0,
      _updateState() { this.refreshes++; }
    };
    // Any accidental annotation/database mutation fails immediately.
    for (const key of ["_annotationManager", "setAnnotations", "setTool"]) {
      Object.defineProperty(internal, key, {
        get() { throw new Error("Unexpected access: " + key); }
      });
    }
    return { type, _internalReader: internal, _initPromise: Promise.resolve() };
  }
  function host(readers = [], preferences = new Map(), paneReady = Promise.resolve()) {
    const listeners = new Set();
    const errors = [];
    const observers = new Map();
    const panes = new Map();
    const prefKey = "extensions.zotero.pdfTextSize.defaultSize";
    function changeSize(value) {
      preferences.set(prefKey, value);
      for (const handler of observers.values()) handler();
    }
    const Zotero = {
      logError(error) { errors.push(error.message); },
      Prefs: {
        get(key, global) {
          assert(key === prefKey && global === true, "Incorrect preference key/scope");
          return preferences.has(key) ? preferences.get(key) : "10";
        },
        registerObserver(key, handler, global) {
          assert(key === prefKey && global === true, "Incorrect observer scope");
          const symbol = Symbol(); observers.set(symbol, handler); return symbol;
        },
        unregisterObserver(symbol) { observers.delete(symbol); }
      },
      PreferencePanes: {
        async register(options) {
          assert(options.pluginID === "test" && options.src === "preferences.xhtml", "Incorrect pane registration");
          await paneReady;
          panes.set(options.id, options);
          return options.id;
        },
        unregister(id) { panes.delete(id); }
      },
      Reader: {
        _readers: readers,
        registerEventListener(type, handler, id) {
          assert(type === "renderToolbar" && id === "test", "Incorrect event registration");
          listeners.add(handler);
        },
        unregisterEventListener(type, handler) { listeners.delete(handler); }
      }
    };
    const api = new Function("Zotero", source + "\nreturn {startup, shutdown};")(Zotero);
    return {
      ...api, errors, listeners, observers, panes, changeSize,
      emit(reader) { for (const handler of listeners) handler({ reader }); },
      add(reader) { readers.push(reader); this.emit(reader); }
    };
  }
  async function check(name, body) { await body(); passed.push(name); }

  await check("Existing readers: size 10; selection, colors and other tools preserved", async () => {
    const r = reader(); const h = host([r]); h.startup({ id: "test" }); await tick();
    const i = r._internalReader;
    assert(i._tools.text.size === 10, "Initial size");
    assert(i._tools.text.color === "#ffd400" && i._tools.ink.size === 2, "Other styles changed");
    assert(i._state.tool.type === "pointer" && i._state.selectedAnnotationIDs[0] === "existing", "Selection changed");
    assert(!h.errors.length, "Unexpected annotation access/error");
    h.shutdown();
  });
  await check("New PDF tabs/windows initialize; repeated render preserves manual size", async () => {
    const h = host(); h.startup({ id: "test" });
    const r = reader(); h.add(r); await tick();
    assert(r._internalReader._tools.text.size === 10, "New reader size");
    r._internalReader._tools.text.size = 18;
    h.emit(r); await tick();
    assert(r._internalReader._tools.text.size === 18, "Manual override lost");
    const next = reader(); h.add(next); await tick();
    assert(next._internalReader._tools.text.size === 10, "Next reader default");
    h.shutdown();
    assert(r._internalReader._tools.text.size === 18, "Disable lost manual override");
    assert(next._internalReader._tools.text.size === 14, "Disable did not restore default");
    assert(h.listeners.size === 0 && !h.errors.length, "Cleanup failed");
  });
  await check("Active text tool refreshes without deselecting annotations", async () => {
    const r = reader("pdf", "text"); const h = host([r]); h.startup({ id: "test" }); await tick();
    const i = r._internalReader;
    assert(i._state.tool === i._tools.text && i._state.tool.size === 10, "Tool identity changed");
    assert(i.refreshes === 1 && i._state.selectedAnnotationIDs[0] === "existing", "Refresh failed");
    h.shutdown();
    assert(i._state.tool.size === 14 && i.refreshes === 2 && !h.errors.length, "Active cleanup failed");
  });
  await check("EPUB and snapshot readers are untouched", async () => {
    const readers = [reader("epub"), reader("snapshot")]; const h = host(readers);
    h.startup({ id: "test" }); await tick();
    assert(readers.every(r => r._internalReader._tools.text.size === 14), "Non-PDF modified");
    h.shutdown();
  });
  await check("Toolbar event before initialization waits for the reader", async () => {
    const r = reader(); const internal = r._internalReader; let ready;
    r._internalReader = undefined;
    r._initPromise = new Promise(resolve => { ready = resolve; });
    const h = host([r]); h.startup({ id: "test" }); h.emit(r); await tick();
    assert(internal._tools.text.size === 14, "Initialized too early");
    r._internalReader = internal; ready(); await tick();
    assert(internal._tools.text.size === 10 && !h.errors.length, "Delayed initialization failed");
    h.shutdown();
  });
  await check("Disable during pending initialization cancels changes", async () => {
    const r = reader(); let ready;
    r._initPromise = new Promise(resolve => { ready = resolve; });
    const h = host([r]); h.startup({ id: "test" }); h.shutdown(); ready(); await tick();
    assert(r._internalReader._tools.text.size === 14 && h.listeners.size === 0, "Changed after disable");
  });
  await check("Closed readers are skipped and initialization errors are contained", async () => {
    const closed = reader(); closed._isTabClosed = true;
    const broken = reader(); broken._initPromise = Promise.reject(new Error("Reader load failed"));
    const h = host([closed, broken]); h.startup({ id: "test" }); await tick();
    assert(closed._internalReader._tools.text.size === 14, "Closed reader changed");
    assert(h.errors.length === 1 && h.errors[0] === "Reader load failed", "Rejection handling");
    h.shutdown();
  });
  await check("Unsupported reader internals report an error without mutation", async () => {
    const r = reader(); delete r._internalReader._tools.text;
    const h = host([r]); h.startup({ id: "test" }); await tick();
    assert(h.errors.length === 1 && h.errors[0].includes("unsupported"), "Missing diagnostic");
    h.shutdown();
  });
  await check("Repeated startup, shutdown and re-enable cleanly manage listeners", async () => {
    const r = reader(); const h = host([r]);
    h.startup({ id: "test" }); h.startup({ id: "test" }); await tick();
    assert(h.listeners.size === 1, "Duplicate listeners");
    h.shutdown(); h.shutdown();
    h.startup({ id: "test" }); await tick();
    assert(r._internalReader._tools.text.size === 10 && h.listeners.size === 1, "Re-enable failed");
    h.shutdown();
    assert(r._internalReader._tools.text.size === 14 && !h.errors.length, "Final cleanup failed");
  });
  await check("Saved size persists across plugin instances", async () => {
    const prefs = new Map(); const h = host([], prefs);
    h.startup({ id: "test" }); h.changeSize("12"); await tick(); h.shutdown();
    const r = reader(); const restarted = host([r], prefs);
    restarted.startup({ id: "test" }); await tick();
    assert(r._internalReader._tools.text.size === 12, "Saved size not loaded");
    restarted.shutdown();
  });
  await check("Settings change updates open readers and cleanup restores original size", async () => {
    const r = reader("pdf", "text"); const h = host([r]); h.startup({ id: "test" }); await tick();
    r._internalReader._tools.text.size = 18;
    h.changeSize("12"); await tick();
    assert(r._internalReader._tools.text.size === 12, "Open reader not updated");
    assert(r._internalReader._state.selectedAnnotationIDs[0] === "existing", "Selection lost");
    h.changeSize("24"); await tick();
    const next = reader(); h.add(next); await tick();
    assert(next._internalReader._tools.text.size === 24, "New reader uses wrong default");
    h.shutdown();
    assert(r._internalReader._tools.text.size === 14, "Original size not restored");
    assert(!h.observers.size && !h.panes.size && !h.errors.length, "Settings cleanup failed");
  });
  await check("Repeated same-value preference event preserves manual override", async () => {
    const r = reader(); const h = host([r]); h.startup({ id: "test" }); await tick();
    r._internalReader._tools.text.size = 18; h.changeSize("10"); await tick();
    assert(r._internalReader._tools.text.size === 18, "Duplicate change reset manual size");
    h.shutdown();
  });
  await check("Invalid settings fall back to 10; pending readers use latest setting", async () => {
    const r = reader(); let ready;
    r._initPromise = new Promise(resolve => { ready = resolve; });
    const h = host([r]); h.startup({ id: "test" }); h.changeSize("12");
    ready(); await tick();
    assert(r._internalReader._tools.text.size === 12, "Pending reader used stale setting");
    for (const invalid of ["bad", "", "0", "11", "999", "NaN"]) {
      h.changeSize(invalid); await tick();
      assert(r._internalReader._tools.text.size === 10, "Invalid size applied");
    }
    h.shutdown();
  });
  await check("Settings pane appears and late registration is removed after disable", async () => {
    const h = host(); h.startup({ id: "test" }); await tick();
    assert(h.panes.get("pdf-text-defaults-preferences").label === "Zotero Text Defaults", "Settings label");
    h.shutdown(); assert(!h.panes.size, "Settings pane not removed");
    let ready; const pending = host([], new Map(), new Promise(resolve => { ready = resolve; }));
    pending.startup({ id: "test" }); pending.shutdown(); ready(); await tick();
    assert(!pending.panes.size && !pending.observers.size, "Late registration leaked");
  });
  return passed;
}

if (typeof module !== "undefined") module.exports = runChecks;
