/**
 * Rate limiters disabled as requested.
 * Replaced with no-op passthrough middlewares so no IP-based request limits are enforced.
 */
const noopLimiter = (req, res, next) => next();

const globalLimiter = noopLimiter;
const authLimiter = noopLimiter;
const apiLimiter = noopLimiter;

module.exports = {
  globalLimiter,
  authLimiter,
  apiLimiter,
};

