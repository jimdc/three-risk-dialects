/**
 * Leverage and liquidation math.
 *
 * Reference: Standard margin trading mechanics as documented by
 * CME Group, FINRA Regulation T, and Hull (2018) "Options, Futures,
 * and Other Derivatives", 10th ed., Chapter 2.
 *
 * All functions are pure. No side effects.
 */

/**
 * Position size given equity and leverage.
 * position = equity * leverage
 *
 * @param {number} equity - Initial equity in account currency
 * @param {number} leverage - Leverage ratio (e.g., 10 for 10x)
 * @returns {number} Total position size
 */
export function positionSize(equity, leverage) {
  return equity * leverage;
}

/**
 * Borrowed amount (debt) in a leveraged position.
 * debt = position - equity = equity * (leverage - 1)
 *
 * @param {number} equity - Initial equity
 * @param {number} leverage - Leverage ratio
 * @returns {number} Borrowed amount
 */
export function debt(equity, leverage) {
  return equity * (leverage - 1);
}

/**
 * Current equity after a percentage price move.
 * The position value changes; debt stays constant.
 *
 * equity_new = equity + position * priceChange
 *            = equity + (equity * leverage) * priceChange
 *            = equity * (1 + leverage * priceChange)
 *
 * @param {number} initialEquity - Starting equity
 * @param {number} leverage - Leverage ratio
 * @param {number} priceChangePct - Price change as decimal (e.g., -0.05 for -5%)
 * @returns {number} Current equity (can be negative)
 */
export function currentEquity(initialEquity, leverage, priceChangePct) {
  return initialEquity * (1 + leverage * priceChangePct);
}

/**
 * Margin ratio: equity / position value.
 * Used to determine if a margin call or liquidation occurs.
 *
 * margin = currentEquity / currentPositionValue
 *
 * @param {number} initialEquity - Starting equity
 * @param {number} leverage - Leverage ratio
 * @param {number} priceChangePct - Price change as decimal
 * @returns {number} Current margin ratio (decimal)
 */
export function marginRatio(initialEquity, leverage, priceChangePct) {
  const eqNow = currentEquity(initialEquity, leverage, priceChangePct);
  const posNow = initialEquity * leverage * (1 + priceChangePct);
  if (posNow <= 0) return 0;
  return eqNow / posNow;
}

/**
 * Price change (%) that triggers liquidation.
 *
 * Liquidation occurs when marginRatio <= maintenanceMargin.
 *
 * Derivation:
 *   equity * (1 + L * dp) / (equity * L * (1 + dp)) = m
 *   (1 + L * dp) = m * L * (1 + dp)
 *   1 + L*dp = m*L + m*L*dp
 *   1 - m*L = dp * (m*L - L)
 *   dp = (1 - m*L) / (L*(m - 1))
 *
 * Simplification for large L: dp approaches -1/L + m (approximately).
 *
 * @param {number} leverage - Leverage ratio
 * @param {number} maintenanceMargin - Maintenance margin as decimal (e.g., 0.05)
 * @returns {number} Price change as decimal that triggers liquidation (negative for longs)
 */
export function liquidationPriceChange(leverage, maintenanceMargin) {
  // For a long position, liquidation on downward move
  const denom = leverage * (maintenanceMargin - 1);
  if (denom === 0) return -Infinity;
  return (1 - maintenanceMargin * leverage) / denom;
}

/**
 * Liquidation price given entry price.
 *
 * @param {number} entryPrice - Entry price of the asset
 * @param {number} leverage - Leverage ratio
 * @param {number} maintenanceMargin - Maintenance margin as decimal
 * @returns {number} Price at which liquidation occurs
 */
export function liquidationPrice(entryPrice, leverage, maintenanceMargin) {
  const dp = liquidationPriceChange(leverage, maintenanceMargin);
  return entryPrice * (1 + dp);
}

/**
 * Return on equity for a given price move.
 * ROE = leverage * priceChange
 *
 * This is the core amplification mechanism of leverage.
 *
 * @param {number} leverage - Leverage ratio
 * @param {number} priceChangePct - Price change as decimal
 * @returns {number} Return on equity as decimal
 */
export function returnOnEquity(leverage, priceChangePct) {
  return leverage * priceChangePct;
}

/**
 * Generate a price path using geometric random walk.
 *
 * Simplification: uses discrete steps with normal returns.
 * Real prices have fat tails and clustering. This model
 * understates extreme moves. Noted for pedagogical honesty.
 *
 * S(t+1) = S(t) * (1 + drift*dt + volatility*sqrt(dt)*Z)
 * where Z ~ N(0,1)
 *
 * @param {number} startPrice - Starting price
 * @param {number} steps - Number of time steps
 * @param {number} annualVol - Annualized volatility as decimal (e.g., 0.3 for 30%)
 * @param {number} annualDrift - Annualized drift as decimal (default 0)
 * @param {number} dt - Time step in years (default 1/252 for daily)
 * @param {function} rng - Random number generator returning N(0,1). Default: Box-Muller.
 * @returns {number[]} Array of prices, length = steps + 1
 */
export function generatePricePath(startPrice, steps, annualVol, annualDrift = 0, dt = 1 / 252, rng = null) {
  if (!rng) {
    rng = boxMullerRng();
  }
  const prices = [startPrice];
  const sqrtDt = Math.sqrt(dt);
  for (let i = 0; i < steps; i++) {
    const z = rng();
    const ret = annualDrift * dt + annualVol * sqrtDt * z;
    prices.push(prices[i] * (1 + ret));
  }
  return prices;
}

/**
 * Box-Muller transform for generating standard normal variates.
 * Returns a function that produces N(0,1) samples.
 *
 * @returns {function} Generator function returning N(0,1) values
 */
export function boxMullerRng() {
  let spare = null;
  return function () {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u, v, s;
    do {
      u = Math.random() * 2 - 1;
      v = Math.random() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    const mul = Math.sqrt(-2 * Math.log(s) / s);
    spare = v * mul;
    return u * mul;
  };
}

/**
 * Compute equity path from a price path and leverage parameters.
 * Returns equity at each step and marks liquidation point if it occurs.
 *
 * @param {number[]} prices - Price path array
 * @param {number} initialEquity - Starting equity
 * @param {number} leverage - Leverage ratio
 * @param {number} maintenanceMargin - Maintenance margin as decimal
 * @returns {{equities: number[], liquidatedAt: number|null, marginRatios: number[]}}
 */
export function equityPath(prices, initialEquity, leverage, maintenanceMargin) {
  const entryPrice = prices[0];
  const equities = [initialEquity];
  const marginRatios = [1 / leverage]; // initial margin = 1/L
  let liquidatedAt = null;

  for (let i = 1; i < prices.length; i++) {
    if (liquidatedAt !== null) {
      equities.push(0);
      marginRatios.push(0);
      continue;
    }

    const priceChange = (prices[i] - entryPrice) / entryPrice;
    const eq = currentEquity(initialEquity, leverage, priceChange);
    const mr = marginRatio(initialEquity, leverage, priceChange);

    if (mr <= maintenanceMargin || eq <= 0) {
      liquidatedAt = i;
      equities.push(Math.max(0, eq));
      marginRatios.push(mr);
    } else {
      equities.push(eq);
      marginRatios.push(mr);
    }
  }

  return { equities, liquidatedAt, marginRatios };
}
