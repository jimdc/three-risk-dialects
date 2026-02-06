/**
 * Option payoff and pricing math.
 *
 * Reference: Black, Fischer and Myron Scholes (1973). "The Pricing of
 * Options and Corporate Liabilities." Journal of Political Economy.
 * Also: Hull (2018) "Options, Futures, and Other Derivatives", 10th ed.
 *
 * Simplifications noted inline. All functions are pure.
 */

/**
 * Call option payoff at expiration.
 * payoff = max(S - K, 0)
 *
 * @param {number} spotPrice - Price of underlying at expiration
 * @param {number} strikePrice - Strike price
 * @returns {number} Payoff (always >= 0)
 */
export function callPayoff(spotPrice, strikePrice) {
  return Math.max(spotPrice - strikePrice, 0);
}

/**
 * Put option payoff at expiration.
 * payoff = max(K - S, 0)
 *
 * @param {number} spotPrice - Price of underlying at expiration
 * @param {number} strikePrice - Strike price
 * @returns {number} Payoff (always >= 0)
 */
export function putPayoff(spotPrice, strikePrice) {
  return Math.max(strikePrice - spotPrice, 0);
}

/**
 * Call option profit at expiration.
 * profit = payoff - premium
 *
 * @param {number} spotPrice - Price of underlying at expiration
 * @param {number} strikePrice - Strike price
 * @param {number} premium - Premium paid to buy the option
 * @returns {number} Profit (can be negative, bounded by -premium)
 */
export function callProfit(spotPrice, strikePrice, premium) {
  return callPayoff(spotPrice, strikePrice) - premium;
}

/**
 * Put option profit at expiration.
 * profit = payoff - premium
 *
 * @param {number} spotPrice - Price of underlying at expiration
 * @param {number} strikePrice - Strike price
 * @param {number} premium - Premium paid to buy the option
 * @returns {number} Profit (can be negative, bounded by -premium)
 */
export function putProfit(spotPrice, strikePrice, premium) {
  return putPayoff(spotPrice, strikePrice) - premium;
}

/**
 * Break-even price for a long call.
 * breakeven = strike + premium
 *
 * @param {number} strikePrice - Strike price
 * @param {number} premium - Premium paid
 * @returns {number} Break-even underlying price
 */
export function callBreakeven(strikePrice, premium) {
  return strikePrice + premium;
}

/**
 * Break-even price for a long put.
 * breakeven = strike - premium
 *
 * @param {number} strikePrice - Strike price
 * @param {number} premium - Premium paid
 * @returns {number} Break-even underlying price
 */
export function putBreakeven(strikePrice, premium) {
  return strikePrice - premium;
}

/**
 * Cumulative standard normal distribution function.
 * Approximation by Abramowitz and Stegun (1964), formula 26.2.17.
 * Max error: 7.5e-8.
 *
 * @param {number} x - Input value
 * @returns {number} P(Z <= x) for Z ~ N(0,1)
 */
export function normCdf(x) {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + p * absX);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX / 2);

  return 0.5 * (1 + sign * y);
}

/**
 * Standard normal probability density function.
 *
 * @param {number} x - Input value
 * @returns {number} phi(x)
 */
export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Black-Scholes call price.
 *
 * C = S * N(d1) - K * e^(-rT) * N(d2)
 *
 * Assumptions (all violated in practice, noted for honesty):
 * - Log-normal returns (real returns have fat tails)
 * - Constant volatility (volatility clusters and smiles)
 * - No dividends (this version)
 * - Continuous trading (markets close)
 * - No transaction costs
 *
 * @param {number} S - Current spot price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration in years
 * @param {number} r - Risk-free rate as decimal
 * @param {number} sigma - Volatility as decimal
 * @returns {number} Theoretical call price
 */
export function bsCallPrice(S, K, T, r, sigma) {
  if (T <= 0) return callPayoff(S, K);
  if (sigma <= 0) return Math.max(S - K * Math.exp(-r * T), 0);

  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);

  return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
}

/**
 * Black-Scholes put price via put-call parity.
 * P = C - S + K * e^(-rT)
 *
 * @param {number} S - Current spot price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration in years
 * @param {number} r - Risk-free rate as decimal
 * @param {number} sigma - Volatility as decimal
 * @returns {number} Theoretical put price
 */
export function bsPutPrice(S, K, T, r, sigma) {
  if (T <= 0) return putPayoff(S, K);
  const callP = bsCallPrice(S, K, T, r, sigma);
  return callP - S + K * Math.exp(-r * T);
}

/**
 * Option theta (time decay) for a call.
 * theta = dC/dT (per year; divide by 365 for daily)
 *
 * theta_call = -(S * sigma * normPdf(d1)) / (2 * sqrt(T)) - r * K * e^(-rT) * N(d2)
 *
 * @param {number} S - Spot price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration in years
 * @param {number} r - Risk-free rate
 * @param {number} sigma - Volatility
 * @returns {number} Theta per year (typically negative for long options)
 */
export function callTheta(S, K, T, r, sigma) {
  if (T <= 0) return 0;
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  return -(S * sigma * normPdf(d1)) / (2 * sqrtT) - r * K * Math.exp(-r * T) * normCdf(d2);
}

/**
 * Generate payoff/profit curve data for a range of spot prices.
 *
 * @param {string} type - "call" or "put"
 * @param {number} strikePrice - Strike price
 * @param {number} premium - Premium paid
 * @param {number} minSpot - Minimum spot price to chart
 * @param {number} maxSpot - Maximum spot price to chart
 * @param {number} steps - Number of data points
 * @returns {{spots: number[], payoffs: number[], profits: number[], breakeven: number}}
 */
export function payoffCurve(type, strikePrice, premium, minSpot, maxSpot, steps = 200) {
  const spots = [];
  const payoffs = [];
  const profits = [];
  const step = (maxSpot - minSpot) / steps;

  const payoffFn = type === "call" ? callPayoff : putPayoff;
  const profitFn = type === "call" ? callProfit : putProfit;
  const breakevenFn = type === "call" ? callBreakeven : putBreakeven;

  for (let i = 0; i <= steps; i++) {
    const spot = minSpot + i * step;
    spots.push(spot);
    payoffs.push(payoffFn(spot, strikePrice));
    profits.push(profitFn(spot, strikePrice, premium));
  }

  return {
    spots,
    payoffs,
    profits,
    breakeven: breakevenFn(strikePrice, premium),
  };
}

/**
 * Generate time decay curve: option value vs days remaining.
 *
 * Shows how option value decays as expiration approaches.
 * Key insight: decay accelerates (non-linear).
 *
 * @param {string} type - "call" or "put"
 * @param {number} S - Current spot price
 * @param {number} K - Strike price
 * @param {number} maxDays - Maximum days to expiration
 * @param {number} r - Risk-free rate
 * @param {number} sigma - Volatility
 * @param {number} steps - Number of data points
 * @returns {{days: number[], values: number[]}}
 */
export function timeDecayCurve(type, S, K, maxDays, r, sigma, steps = 100) {
  const days = [];
  const values = [];
  const priceFn = type === "call" ? bsCallPrice : bsPutPrice;

  for (let i = 0; i <= steps; i++) {
    const d = maxDays * (1 - i / steps); // count down from maxDays to 0
    days.push(d);
    const T = d / 365;
    values.push(priceFn(S, K, T, r, sigma));
  }

  return { days, values };
}
