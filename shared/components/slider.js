/**
 * Slider input component.
 *
 * Creates a labeled range slider with live value display.
 * Designed for mechanism exploration: every slider change
 * must trigger a visible chart update.
 *
 * Labels accept either plain strings or {jargon, plain} objects
 * for the jargon toggle feature.
 */

import { t, onModeChange } from "../../shared/i18n/jargon-toggle.js";

/**
 * Create a slider control with label and value display.
 *
 * @param {object} opts
 * @param {string} opts.id - Unique ID for the slider
 * @param {string|{jargon: string, plain: string}} opts.label - Display label
 * @param {number} opts.min - Minimum value
 * @param {number} opts.max - Maximum value
 * @param {number} opts.step - Step size
 * @param {number} opts.value - Initial value
 * @param {string} opts.unit - Unit suffix (e.g., "%", "x", "$")
 * @param {function} opts.format - Custom format function for display value
 * @param {function} opts.onChange - Callback(newValue) on change
 * @returns {HTMLElement} Container element
 */
export function createSlider(opts) {
  const {
    id,
    label,
    min,
    max,
    step,
    value,
    unit = "",
    format = null,
    onChange = null,
  } = opts;

  const container = document.createElement("div");
  container.className = "slider-control";

  const labelRow = document.createElement("div");
  labelRow.className = "slider-label-row";

  const labelEl = document.createElement("label");
  labelEl.htmlFor = id;
  labelEl.textContent = t(label);

  const valueEl = document.createElement("span");
  valueEl.className = "slider-value";
  valueEl.id = `${id}-value`;

  labelRow.appendChild(labelEl);
  labelRow.appendChild(valueEl);

  const input = document.createElement("input");
  input.type = "range";
  input.id = id;
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;

  function updateDisplay(val) {
    const numVal = parseFloat(val);
    if (format) {
      valueEl.textContent = format(numVal);
    } else {
      valueEl.textContent = numVal + unit;
    }
  }

  updateDisplay(value);

  input.addEventListener("input", (e) => {
    const val = parseFloat(e.target.value);
    updateDisplay(val);
    if (onChange) onChange(val);
  });

  // Re-render label when jargon mode changes
  onModeChange(() => {
    labelEl.textContent = t(label);
  });

  container.appendChild(labelRow);
  container.appendChild(input);

  // Expose API for programmatic access
  container.getValue = () => parseFloat(input.value);
  container.setValue = (v) => {
    input.value = v;
    updateDisplay(v);
  };
  container.setRange = (newMin, newMax) => {
    input.min = newMin;
    input.max = newMax;
    // Clamp current value if out of new range
    const current = parseFloat(input.value);
    if (current < newMin) {
      input.value = newMin;
      updateDisplay(newMin);
    } else if (current > newMax) {
      input.value = newMax;
      updateDisplay(newMax);
    } else {
      updateDisplay(current);
    }
  };

  return container;
}

/**
 * Create a group of sliders in a panel.
 *
 * @param {string|{jargon: string, plain: string}} title - Panel title
 * @param {object[]} sliderConfigs - Array of slider option objects
 * @param {function} onAnyChange - Callback when any slider changes
 * @returns {{element: HTMLElement, getValues: function}}
 */
export function createSliderPanel(title, sliderConfigs, onAnyChange = null) {
  const panel = document.createElement("div");
  panel.className = "slider-panel";

  if (title) {
    const heading = document.createElement("h3");
    heading.textContent = t(title);
    panel.appendChild(heading);

    onModeChange(() => {
      heading.textContent = t(title);
    });
  }

  const sliders = {};

  for (const config of sliderConfigs) {
    const slider = createSlider({
      ...config,
      onChange: (val) => {
        if (config.onChange) config.onChange(val);
        if (onAnyChange) onAnyChange(getValues());
      },
    });
    sliders[config.id] = slider;
    panel.appendChild(slider);
  }

  function getValues() {
    const vals = {};
    for (const [id, slider] of Object.entries(sliders)) {
      vals[id] = slider.getValue();
    }
    return vals;
  }

  return { element: panel, getValues, sliders };
}
