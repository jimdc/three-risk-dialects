/**
 * Minimal chart rendering using Canvas 2D.
 *
 * Design principles (per Cairo, "The Truthful Art"):
 * - Minimal ink. No gridlines unless they aid reading.
 * - Explicit axis labels. No ambiguity about units.
 * - No decorative elements. Every pixel encodes data or aids interpretation.
 * - Annotations (thresholds, markers) must be visually distinct from data.
 */

const COLORS = {
  primary: "#2563eb",
  secondary: "#dc2626",
  tertiary: "#059669",
  annotation: "#9333ea",
  axis: "#374151",
  grid: "#e5e7eb",
  text: "#111827",
  lightText: "#6b7280",
  background: "#ffffff",
  danger: "#dc2626",
  warning: "#d97706",
  zero: "#9ca3af",
};

const DEFAULTS = {
  paddingTop: 20,
  paddingRight: 20,
  paddingBottom: 50,
  paddingLeft: 65,
  fontSize: 12,
  tickLength: 5,
  lineWidth: 2,
};

/**
 * Create a chart instance bound to a canvas element.
 *
 * @param {HTMLCanvasElement} canvas - Target canvas element
 * @param {object} opts - Configuration overrides
 * @returns {object} Chart API
 */
export function createChart(canvas, opts = {}) {
  const ctx = canvas.getContext("2d");
  const config = { ...DEFAULTS, ...opts };

  // Handle high-DPI displays
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = rect.height;
  const plotLeft = config.paddingLeft;
  const plotRight = width - config.paddingRight;
  const plotTop = config.paddingTop;
  const plotBottom = height - config.paddingBottom;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  let xMin, xMax, yMin, yMax;

  function setRange(xRange, yRange) {
    [xMin, xMax] = xRange;
    [yMin, yMax] = yRange;
  }

  function toPixelX(val) {
    return plotLeft + ((val - xMin) / (xMax - xMin)) * plotWidth;
  }

  function toPixelY(val) {
    return plotBottom - ((val - yMin) / (yMax - yMin)) * plotHeight;
  }

  function clear() {
    ctx.clearRect(0, 0, width, height);
  }

  function drawAxes(xLabel, yLabel, xTicks, yTicks) {
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 1;
    ctx.font = `${config.fontSize}px monospace`;
    ctx.fillStyle = COLORS.text;

    // X axis
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotBottom);
    ctx.lineTo(plotRight, plotBottom);
    ctx.stroke();

    // Y axis
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotTop);
    ctx.lineTo(plotLeft, plotBottom);
    ctx.stroke();

    // X ticks
    if (xTicks) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const val of xTicks) {
        const x = toPixelX(val);
        if (x < plotLeft || x > plotRight) continue;
        ctx.beginPath();
        ctx.moveTo(x, plotBottom);
        ctx.lineTo(x, plotBottom + config.tickLength);
        ctx.stroke();
        ctx.fillText(formatTick(val), x, plotBottom + config.tickLength + 3);
      }
    }

    // Y ticks
    if (yTicks) {
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const val of yTicks) {
        const y = toPixelY(val);
        if (y < plotTop || y > plotBottom) continue;
        ctx.beginPath();
        ctx.moveTo(plotLeft - config.tickLength, y);
        ctx.lineTo(plotLeft, y);
        ctx.stroke();
        ctx.fillText(formatTick(val), plotLeft - config.tickLength - 3, y);
      }
    }

    // X label
    if (xLabel) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.lightText;
      ctx.fillText(xLabel, plotLeft + plotWidth / 2, height - 12);
    }

    // Y label
    if (yLabel) {
      ctx.save();
      ctx.translate(14, plotTop + plotHeight / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.lightText;
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }

    ctx.fillStyle = COLORS.text;
  }

  function drawLine(xData, yData, color = COLORS.primary, lineWidth = config.lineWidth) {
    if (xData.length === 0) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(toPixelX(xData[0]), toPixelY(yData[0]));
    for (let i = 1; i < xData.length; i++) {
      ctx.lineTo(toPixelX(xData[i]), toPixelY(yData[i]));
    }
    ctx.stroke();
  }

  function drawHorizontalLine(yVal, color = COLORS.zero, dashed = false) {
    const y = toPixelY(yVal);
    if (y < plotTop || y > plotBottom) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawVerticalLine(xVal, color = COLORS.annotation, dashed = true) {
    const x = toPixelX(xVal);
    if (x < plotLeft || x > plotRight) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, plotTop);
    ctx.lineTo(x, plotBottom);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawMarker(xVal, yVal, color = COLORS.danger, radius = 5) {
    const x = toPixelX(xVal);
    const y = toPixelY(yVal);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }

  function drawAnnotation(xVal, yVal, text, color = COLORS.annotation) {
    const x = toPixelX(xVal);
    const y = toPixelY(yVal);
    ctx.font = `${config.fontSize}px monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, x + 6, y - 4);
  }

  function drawArea(xData, yData, baselineY, color = COLORS.primary, opacity = 0.1) {
    if (xData.length === 0) return;
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.moveTo(toPixelX(xData[0]), toPixelY(baselineY));
    for (let i = 0; i < xData.length; i++) {
      ctx.lineTo(toPixelX(xData[i]), toPixelY(yData[i]));
    }
    ctx.lineTo(toPixelX(xData[xData.length - 1]), toPixelY(baselineY));
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  return {
    setRange,
    clear,
    drawAxes,
    drawLine,
    drawHorizontalLine,
    drawVerticalLine,
    drawMarker,
    drawAnnotation,
    drawArea,
    toPixelX,
    toPixelY,
    colors: COLORS,
    plotBounds: { left: plotLeft, right: plotRight, top: plotTop, bottom: plotBottom },
  };
}

/**
 * Generate evenly spaced tick values.
 *
 * @param {number} min - Range minimum
 * @param {number} max - Range maximum
 * @param {number} count - Approximate number of ticks
 * @returns {number[]} Tick values
 */
export function autoTicks(min, max, count = 5) {
  const range = max - min;
  if (range === 0) return [min];
  const rawStep = range / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;

  let step;
  if (residual <= 1.5) step = magnitude;
  else if (residual <= 3.5) step = 2 * magnitude;
  else if (residual <= 7.5) step = 5 * magnitude;
  else step = 10 * magnitude;

  const ticks = [];
  let tick = Math.ceil(min / step) * step;
  while (tick <= max) {
    ticks.push(tick);
    tick += step;
  }
  return ticks;
}

function formatTick(val) {
  if (Math.abs(val) >= 1000) return val.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (Math.abs(val) >= 1) return val.toFixed(1);
  if (Math.abs(val) >= 0.01) return val.toFixed(2);
  return val.toFixed(4);
}
