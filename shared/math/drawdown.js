/**
 * Drawdown and recovery calculations.
 *
 * A drawdown is the decline from a historical peak to a subsequent trough.
 * Recovery is the time from trough back to the previous peak level.
 *
 * Key insight: losses and gains are not symmetric.
 * A 50% loss requires a 100% gain to recover.
 * Formula: required_gain = 1 / (1 - loss) - 1
 *
 * Sources:
 * - Magdon-Ismail, Atiya (2004). "Maximum Drawdown." Risk Magazine.
 * - Lo (2001). "Risk Management for Hedge Funds."
 */

/**
 * Compute the required gain to recover from a given loss.
 *
 * @param {number} lossFraction - Loss as a fraction (0 to 1). E.g., 0.5 = 50% loss.
 * @returns {number} Required gain as a fraction. E.g., 1.0 = 100% gain needed.
 */
export function requiredGainToRecover(lossFraction) {
  if (lossFraction >= 1) return Infinity;
  if (lossFraction <= 0) return 0;
  return 1 / (1 - lossFraction) - 1;
}

/**
 * Compute drawdown series from a price series.
 * Drawdown at each point = (peak - price) / peak.
 *
 * @param {number[]} prices - Array of prices (chronological order).
 * @returns {{drawdowns: number[], peaks: number[], maxDrawdown: number, maxDrawdownIndex: number}}
 */
export function computeDrawdownSeries(prices) {
  const drawdowns = [];
  const peaks = [];
  let peak = prices[0];
  let maxDrawdown = 0;
  let maxDrawdownIndex = 0;

  for (let i = 0; i < prices.length; i++) {
    if (prices[i] > peak) {
      peak = prices[i];
    }
    peaks.push(peak);
    const dd = (peak - prices[i]) / peak;
    drawdowns.push(dd);
    if (dd > maxDrawdown) {
      maxDrawdown = dd;
      maxDrawdownIndex = i;
    }
  }

  return { drawdowns, peaks, maxDrawdown, maxDrawdownIndex };
}

/**
 * Find all drawdown episodes (peak-to-trough-to-recovery).
 *
 * @param {number[]} prices - Array of prices.
 * @param {number} threshold - Minimum drawdown to count as an episode (e.g., 0.1 = 10%).
 * @returns {Array<{peakIndex: number, troughIndex: number, recoveryIndex: number|null, drawdown: number, recoveryDays: number|null}>}
 */
export function findDrawdownEpisodes(prices, threshold = 0.1) {
  const episodes = [];
  let peak = prices[0];
  let peakIndex = 0;
  let inDrawdown = false;
  let troughIndex = 0;
  let trough = prices[0];

  for (let i = 1; i < prices.length; i++) {
    if (!inDrawdown) {
      if (prices[i] > peak) {
        peak = prices[i];
        peakIndex = i;
      }
      const dd = (peak - prices[i]) / peak;
      if (dd >= threshold) {
        inDrawdown = true;
        trough = prices[i];
        troughIndex = i;
      }
    } else {
      if (prices[i] < trough) {
        trough = prices[i];
        troughIndex = i;
      }
      if (prices[i] >= peak) {
        // Recovery complete
        const drawdown = (peak - trough) / peak;
        episodes.push({
          peakIndex,
          troughIndex,
          recoveryIndex: i,
          drawdown,
          recoveryDays: i - troughIndex,
        });
        inDrawdown = false;
        peak = prices[i];
        peakIndex = i;
      }
    }
  }

  // Handle ongoing drawdown (no recovery yet)
  if (inDrawdown) {
    const drawdown = (peak - trough) / peak;
    episodes.push({
      peakIndex,
      troughIndex,
      recoveryIndex: null,
      drawdown,
      recoveryDays: null,
    });
  }

  return episodes;
}

/**
 * Sample a price series to weekly frequency (every 5th point).
 *
 * @param {Array<{date: string, close: number}>} data - Daily price data.
 * @param {number} interval - Sampling interval (default 5 = weekly).
 * @returns {Array<{date: string, close: number}>}
 */
export function samplePrices(data, interval = 5) {
  const result = [];
  for (let i = 0; i < data.length; i += interval) {
    result.push(data[i]);
  }
  // Always include last point
  if (result[result.length - 1] !== data[data.length - 1]) {
    result.push(data[data.length - 1]);
  }
  return result;
}
