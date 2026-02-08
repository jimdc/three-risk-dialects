/**
 * Multi-dimension toggle system.
 *
 * Manages N independent toggle dimensions, each with:
 * - Persistent localStorage state
 * - Per-dimension change listeners
 * - Segmented-control UI
 *
 * Dimensions:
 *   lang     — Beginner / TradFi / DeFi (terminology)
 *   horizon  — Day Trader / Annual / Generational (time scale)
 *   regime   — Pre-2008 / Post-GFC / Post-COVID (historical era)
 *   analogy  — Finance / Physics / Biology (conceptual lens)
 *
 * Backward compatible: t(pair) defaults to the "lang" dimension,
 * so existing labs that only use the language toggle need no changes.
 */

const DIMENSIONS = {
  lang: {
    storageKey: "mechanism-labs-jargon-mode",
    values: ["layperson", "tradfi", "defi"],
    default: "layperson",
    labels: { layperson: "Beginner", tradfi: "TradFi", defi: "DeFi" },
    groupLabel: "Terminology",
    migration: { plain: "layperson", jargon: "tradfi" },
    fallbackKeys: { layperson: "plain", tradfi: "jargon", defi: "jargon" }
  },
  horizon: {
    storageKey: "mechanism-labs-time-horizon",
    values: ["dayTrader", "annual", "generational"],
    default: "annual",
    labels: { dayTrader: "Day Trader", annual: "Annual", generational: "Generational" },
    groupLabel: "Time Horizon",
    migration: {},
    fallbackKeys: {}
  },
  regime: {
    storageKey: "mechanism-labs-regime",
    values: ["pre2008", "postGFC", "postCOVID"],
    default: "postGFC",
    labels: { pre2008: "Pre-2008", postGFC: "Post-GFC", postCOVID: "Post-COVID" },
    groupLabel: "Historical Regime",
    migration: {},
    fallbackKeys: {}
  },
  analogy: {
    storageKey: "mechanism-labs-analogy",
    values: ["finance", "physics", "biology"],
    default: "finance",
    labels: { finance: "Finance", physics: "Physics", biology: "Biology" },
    groupLabel: "Analogy Lens",
    migration: {},
    fallbackKeys: {}
  }
};

// --- Storage ---

let storageAvailable = true;
try {
  localStorage.setItem("__test__", "1");
  localStorage.removeItem("__test__");
} catch (e) {
  storageAvailable = false;
}

// --- State ---

const state = {};       // { dimId: currentValue }
const listeners = {};   // { dimId: [fn, ...] }
const anyListeners = [];

for (const [id, dim] of Object.entries(DIMENSIONS)) {
  listeners[id] = [];

  let raw = storageAvailable ? localStorage.getItem(dim.storageKey) : null;
  if (raw && dim.migration[raw]) raw = dim.migration[raw];
  if (!dim.values.includes(raw)) raw = dim.default;
  state[id] = raw;

  if (storageAvailable) {
    localStorage.setItem(dim.storageKey, raw);
  }
}

// --- Core API ---

/**
 * Get the current value for a dimension.
 * @param {string} dimId - Dimension ID (default: "lang")
 * @returns {string}
 */
export function getMode(dimId = "lang") {
  return state[dimId];
}

/**
 * Set the value for a dimension. Fires per-dimension and any-change listeners.
 * @param {string} dimId - Dimension ID
 * @param {string} value - New value
 */
export function setMode(dimId, value) {
  const dim = DIMENSIONS[dimId];
  if (!dim || !dim.values.includes(value)) return;
  state[dimId] = value;
  if (storageAvailable) {
    localStorage.setItem(dim.storageKey, value);
  }
  for (const fn of listeners[dimId]) fn(value);
  for (const fn of anyListeners) fn(dimId, value);
}

/**
 * Register a listener for a specific dimension change.
 * @param {string} dimId - Dimension ID
 * @param {function} fn - Callback(newValue)
 */
export function onDimensionChange(dimId, fn) {
  if (listeners[dimId]) listeners[dimId].push(fn);
}

/**
 * Register a listener that fires when ANY dimension changes.
 * @param {function} fn - Callback(dimId, newValue)
 */
export function onAnyChange(fn) {
  anyListeners.push(fn);
}

/**
 * Pick the right text for a dimension's current mode.
 *
 * Accepts either:
 * - A plain string (returned as-is)
 * - An object with mode keys (e.g., {layperson, tradfi, defi})
 * - Legacy format {jargon, plain} (auto-mapped for "lang" dimension)
 *
 * @param {string|object} pair - Text object or plain string
 * @param {string} dimId - Dimension to resolve against (default: "lang")
 * @returns {string}
 */
export function t(pair, dimId = "lang") {
  if (typeof pair === "string") return pair;
  if (pair && typeof pair === "object") {
    const current = state[dimId];
    if (pair[current] !== undefined) return pair[current];
    // Backward compat fallback (mainly for "lang" dimension)
    const dim = DIMENSIONS[dimId];
    if (dim && dim.fallbackKeys[current] !== undefined) {
      const fallbackKey = dim.fallbackKeys[current];
      if (pair[fallbackKey] !== undefined) return pair[fallbackKey];
    }
    // Last resort for lang dimension
    if (dimId === "lang") return pair.jargon || pair.tradfi || "";
    return "";
  }
  return "";
}

// --- UI ---

/**
 * Create a segmented control for one dimension.
 * @param {string} dimId - Dimension ID
 * @returns {HTMLFieldSetElement}
 */
export function createDimensionSelector(dimId) {
  const dim = DIMENSIONS[dimId];
  if (!dim) return document.createElement("fieldset");

  const container = document.createElement("fieldset");
  container.className = "mode-selector";
  container.setAttribute("role", "radiogroup");
  container.setAttribute("aria-label", dim.groupLabel);

  const buttons = [];
  for (const val of dim.values) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mode-option" + (state[dimId] === val ? " active" : "");
    btn.textContent = dim.labels[val];
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", state[dimId] === val ? "true" : "false");
    btn.addEventListener("click", () => setMode(dimId, val));
    buttons.push(btn);
    container.appendChild(btn);
  }

  onDimensionChange(dimId, (mode) => {
    buttons.forEach((btn, i) => {
      const isActive = dim.values[i] === mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-checked", isActive ? "true" : "false");
    });
  });

  return container;
}

/**
 * Create a collapsible lens panel with multiple dimension selectors.
 * Inserts itself after the nav element.
 *
 * @param {string[]} dimIds - Dimension IDs to include (e.g., ["horizon", "regime", "analogy"])
 * @returns {HTMLElement}
 */
export function createLensPanel(dimIds) {
  const panel = document.createElement("div");
  panel.className = "lens-panel";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "lens-toggle-trigger";
  trigger.textContent = "\u25B8 Lenses";
  trigger.setAttribute("aria-expanded", "false");

  const content = document.createElement("div");
  content.className = "lens-panel-content";
  content.style.display = "none";

  trigger.addEventListener("click", () => {
    const open = content.style.display === "none";
    content.style.display = open ? "block" : "none";
    trigger.textContent = (open ? "\u25BE" : "\u25B8") + " Lenses";
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
    panel.classList.toggle("open", open);
  });

  for (const dimId of dimIds) {
    const dim = DIMENSIONS[dimId];
    if (!dim) continue;

    const row = document.createElement("div");
    row.className = "lens-row";

    const label = document.createElement("span");
    label.className = "lens-label";
    label.textContent = dim.groupLabel;

    row.appendChild(label);
    row.appendChild(createDimensionSelector(dimId));
    content.appendChild(row);
  }

  panel.appendChild(trigger);
  panel.appendChild(content);

  return panel;
}

// --- Backward-compatible aliases (match jargon-toggle.js exports) ---

/** @deprecated Use onDimensionChange("lang", fn) */
export function onModeChange(fn) {
  onDimensionChange("lang", fn);
}

/** @deprecated Use createDimensionSelector("lang") */
export function createModeSelector() {
  return createDimensionSelector("lang");
}

/** @deprecated Use createModeSelector() */
export const createToggleButton = createModeSelector;
