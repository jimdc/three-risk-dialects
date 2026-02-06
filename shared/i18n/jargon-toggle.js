/**
 * Terminology mode selector.
 *
 * Manages a persistent 3-way choice between:
 * - "layperson" (plain English for beginners)
 * - "tradfi" (traditional finance terminology)
 * - "defi" (crypto-native terminology and framing)
 *
 * All text-rendering code uses t() to pick the right version.
 * Components register listeners via onModeChange() to re-render
 * when the user switches modes.
 *
 * Default mode is "layperson" -- new users see plain English first,
 * then switch to technical terms after building intuition.
 *
 * Text fields accept:
 * - Plain strings (returned as-is)
 * - {layperson, tradfi, defi} objects (new 3-key format)
 * - {jargon, plain} objects (legacy 2-key format, backward compatible)
 */

const STORAGE_KEY = "mechanism-labs-jargon-mode";
const VALID_MODES = ["layperson", "tradfi", "defi"];
const MIGRATION = { plain: "layperson", jargon: "tradfi" };
const FALLBACK_KEYS = { layperson: "plain", tradfi: "jargon", defi: "jargon" };

let storageAvailable = true;
try {
  localStorage.setItem("__test__", "1");
  localStorage.removeItem("__test__");
} catch (e) {
  storageAvailable = false;
}

// Read stored mode, migrate old values, validate
let raw = storageAvailable ? localStorage.getItem(STORAGE_KEY) : null;
if (raw && MIGRATION[raw]) raw = MIGRATION[raw];
if (!VALID_MODES.includes(raw)) raw = "layperson";
let currentMode = raw;

// Persist migrated value
if (storageAvailable) {
  localStorage.setItem(STORAGE_KEY, currentMode);
}

const listeners = [];

export function getMode() {
  return currentMode;
}

export function setMode(mode) {
  if (!VALID_MODES.includes(mode)) return;
  currentMode = mode;
  if (storageAvailable) {
    localStorage.setItem(STORAGE_KEY, mode);
  }
  for (const fn of listeners) fn(mode);
}

export function onModeChange(fn) {
  listeners.push(fn);
}

/**
 * Pick the right text for the current mode.
 *
 * Accepts either:
 * - A plain string (returned as-is)
 * - An object with mode keys: {layperson, tradfi, defi}
 * - Legacy format: {jargon, plain} (auto-mapped)
 *
 * @param {string|object} pair
 * @returns {string}
 */
export function t(pair) {
  if (typeof pair === "string") return pair;
  if (pair && typeof pair === "object") {
    // Direct match for current mode
    if (pair[currentMode] !== undefined) return pair[currentMode];
    // Backward compat: map new mode names to old keys
    const fallbackKey = FALLBACK_KEYS[currentMode];
    if (fallbackKey && pair[fallbackKey] !== undefined) return pair[fallbackKey];
    // Last resort
    return pair.jargon || pair.tradfi || "";
  }
  return "";
}

/**
 * Create the mode selector element for insertion into nav.
 * Returns a segmented control with 3 radio-style buttons.
 * @returns {HTMLFieldSetElement}
 */
export function createModeSelector() {
  const container = document.createElement("fieldset");
  container.className = "mode-selector";
  container.setAttribute("role", "radiogroup");
  container.setAttribute("aria-label", "Terminology mode");

  const modes = [
    { value: "layperson", label: "Beginner" },
    { value: "tradfi", label: "TradFi" },
    { value: "defi", label: "DeFi" }
  ];

  const buttons = [];
  for (const m of modes) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mode-option" + (currentMode === m.value ? " active" : "");
    btn.textContent = m.label;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", currentMode === m.value ? "true" : "false");
    btn.addEventListener("click", () => setMode(m.value));
    buttons.push(btn);
    container.appendChild(btn);
  }

  onModeChange((mode) => {
    buttons.forEach((btn, i) => {
      const isActive = modes[i].value === mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-checked", isActive ? "true" : "false");
    });
  });

  return container;
}

// Backward-compatible alias
export const createToggleButton = createModeSelector;
