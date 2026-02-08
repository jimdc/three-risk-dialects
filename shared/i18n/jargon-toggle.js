/**
 * Backward-compatible wrapper around lens-toggle.js.
 *
 * All existing labs import from this file. It re-exports the
 * lang-dimension API from the multi-dimension system.
 *
 * When bundle.py strips imports/exports, this file becomes empty.
 * All functions come from lens-toggle.js which is inlined first.
 */

export {
  getMode,
  setMode,
  t,
  onModeChange,
  onAnyChange,
  onDimensionChange,
  createModeSelector,
  createToggleButton,
  createDimensionSelector,
  createLensPanel
} from "./lens-toggle.js";
