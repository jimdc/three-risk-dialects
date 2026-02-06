/**
 * Bond pricing and duration calculations.
 *
 * Duration measures a bond's price sensitivity to yield changes.
 * Modified duration: approximate percentage price change per 1% yield change.
 * Convexity: second-order correction for large yield changes.
 *
 * Price = sum of discounted cash flows = sum(C / (1+y)^t) + F / (1+y)^n
 * where C = coupon, y = yield per period, F = face value, n = periods.
 *
 * Sources:
 * - Fabozzi (2012). "Bond Markets, Analysis and Strategies."
 * - Tuckman & Serrano (2011). "Fixed Income Securities."
 * - Hull (2018). "Options, Futures, and Other Derivatives." Ch. 4.
 */

/**
 * Price a fixed-rate bond given yield to maturity.
 *
 * @param {number} faceValue - Par value (e.g., 1000).
 * @param {number} couponRate - Annual coupon rate (e.g., 0.05 = 5%).
 * @param {number} ytm - Annual yield to maturity (e.g., 0.04 = 4%).
 * @param {number} years - Years to maturity.
 * @param {number} frequency - Coupon payments per year (default 2 = semiannual).
 * @returns {number} Bond price.
 */
export function bondPrice(faceValue, couponRate, ytm, years, frequency = 2) {
  const n = years * frequency;
  const c = (couponRate * faceValue) / frequency;
  const y = ytm / frequency;

  if (y === 0) {
    return c * n + faceValue;
  }

  let pv = 0;
  for (let t = 1; t <= n; t++) {
    pv += c / Math.pow(1 + y, t);
  }
  pv += faceValue / Math.pow(1 + y, n);

  return pv;
}

/**
 * Compute Macaulay duration (weighted average time of cash flows).
 *
 * @param {number} faceValue - Par value.
 * @param {number} couponRate - Annual coupon rate.
 * @param {number} ytm - Annual yield to maturity.
 * @param {number} years - Years to maturity.
 * @param {number} frequency - Coupon payments per year (default 2).
 * @returns {number} Macaulay duration in years.
 */
export function macaulayDuration(faceValue, couponRate, ytm, years, frequency = 2) {
  const n = years * frequency;
  const c = (couponRate * faceValue) / frequency;
  const y = ytm / frequency;
  const price = bondPrice(faceValue, couponRate, ytm, years, frequency);

  let weightedTime = 0;
  for (let t = 1; t <= n; t++) {
    const cf = t < n ? c : c + faceValue;
    const pv = cf / Math.pow(1 + y, t);
    weightedTime += (t / frequency) * pv;
  }

  return weightedTime / price;
}

/**
 * Compute modified duration.
 * Modified duration = Macaulay duration / (1 + y/frequency).
 * Approximates percentage price change per 1% yield change.
 *
 * @param {number} faceValue - Par value.
 * @param {number} couponRate - Annual coupon rate.
 * @param {number} ytm - Annual yield to maturity.
 * @param {number} years - Years to maturity.
 * @param {number} frequency - Coupon payments per year (default 2).
 * @returns {number} Modified duration in years.
 */
export function modifiedDuration(faceValue, couponRate, ytm, years, frequency = 2) {
  const macD = macaulayDuration(faceValue, couponRate, ytm, years, frequency);
  return macD / (1 + ytm / frequency);
}

/**
 * Compute bond convexity.
 *
 * @param {number} faceValue - Par value.
 * @param {number} couponRate - Annual coupon rate.
 * @param {number} ytm - Annual yield to maturity.
 * @param {number} years - Years to maturity.
 * @param {number} frequency - Coupon payments per year (default 2).
 * @returns {number} Convexity.
 */
export function bondConvexity(faceValue, couponRate, ytm, years, frequency = 2) {
  const n = years * frequency;
  const c = (couponRate * faceValue) / frequency;
  const y = ytm / frequency;
  const price = bondPrice(faceValue, couponRate, ytm, years, frequency);

  let sum = 0;
  for (let t = 1; t <= n; t++) {
    const cf = t < n ? c : c + faceValue;
    sum += cf * t * (t + 1) / Math.pow(1 + y, t + 2);
  }

  return sum / (price * frequency * frequency);
}

/**
 * Approximate price change using duration and convexity.
 * dP/P ≈ -D_mod * dy + 0.5 * C * dy^2
 *
 * @param {number} modDuration - Modified duration.
 * @param {number} convexity - Convexity.
 * @param {number} yieldChange - Change in yield (e.g., 0.01 = +100 bps).
 * @returns {number} Approximate percentage price change.
 */
export function approxPriceChange(modDuration, convexity, yieldChange) {
  return -modDuration * yieldChange + 0.5 * convexity * yieldChange * yieldChange;
}

/**
 * Generate price-yield curve data for a bond.
 *
 * @param {number} faceValue - Par value.
 * @param {number} couponRate - Annual coupon rate.
 * @param {number} years - Years to maturity.
 * @param {number} yieldMin - Minimum yield to plot.
 * @param {number} yieldMax - Maximum yield to plot.
 * @param {number} steps - Number of data points.
 * @returns {{yields: number[], prices: number[]}}
 */
export function priceYieldCurve(faceValue, couponRate, years, yieldMin = 0, yieldMax = 0.12, steps = 100) {
  const yields = [];
  const prices = [];
  const dy = (yieldMax - yieldMin) / steps;

  for (let i = 0; i <= steps; i++) {
    const y = yieldMin + i * dy;
    yields.push(y);
    prices.push(bondPrice(faceValue, couponRate, y, years));
  }

  return { yields, prices };
}
