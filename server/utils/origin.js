/**
 * Origin and CORS helpers for local development and multi-origin production hosting.
 */

const normalizeOrigin = (origin) => String(origin || '').trim().replace(/\/+$/, '');

/**
 * Parse comma-separated CLIENT_URL origins into normalized origin strings.
 * @returns {string[]}
 */
const getAllowedOrigins = () => {
    const raw = process.env.CLIENT_URL || 'http://localhost:5173';
    const origins = raw
        .split(',')
        .map(normalizeOrigin)
        .filter(Boolean);

    return origins.length > 0 ? origins : ['http://localhost:5173'];
};

/**
 * Determine whether a request origin is permitted for CORS and Socket.IO.
 * @param {string|undefined} origin
 * @returns {boolean}
 */
const isOriginAllowed = (origin) => {
    // Allow requests without an Origin header (health checks, server-to-server, curl)
    if (!origin) return true;

    if (process.env.NODE_ENV === 'development') {
        const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        if (isLocalhost) return true;
    }

    const normalized = normalizeOrigin(origin);
    return getAllowedOrigins().includes(normalized);
};

/**
 * Resolve a safe frontend redirect origin for OAuth callbacks.
 * Prevents open redirects by allowing only configured CLIENT_URL origins
 * (plus localhost/127.0.0.1 in development).
 * @param {string|undefined} returnTo
 * @returns {string}
 */
const resolveClientOrigin = (returnTo) => {
    const allowedOrigins = getAllowedOrigins();
    const fallbackOrigin = allowedOrigins[0];

    if (!returnTo) return fallbackOrigin;

    try {
        const parsed = new URL(returnTo);
        const normalizedCandidate = normalizeOrigin(parsed.origin);

        if (allowedOrigins.includes(normalizedCandidate)) {
            return normalizedCandidate;
        }

        if (
            process.env.NODE_ENV === 'development' &&
            (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
        ) {
            return normalizedCandidate;
        }
    } catch {
        // Invalid URL — fall back to configured CLIENT_URL
    }

    return fallbackOrigin;
};

module.exports = {
    normalizeOrigin,
    getAllowedOrigins,
    isOriginAllowed,
    resolveClientOrigin,
};

