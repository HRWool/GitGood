// Sprint 3 security fix (McCumber's Cube concern S1): limit repeated failed sign-ins.
// Without this, anyone could guess passwords against POST /api/auth/login as fast as the
// server answers. Failures are counted per email and per client address in memory; after
// MAX_FAILURES inside WINDOW_MS that email (or address) is locked until the window passes.
// In-memory is enough for one local server; a shared store (e.g. the database) would be
// needed if Git Good ever ran on more than one server.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

function createLoginLimiter({ maxFailures = MAX_FAILURES, windowMs = WINDOW_MS, now = Date.now } = {}) {
  const failures = new Map(); // key -> { count, resetAt }

  function current(key) {
    const entry = failures.get(key);
    if (entry && entry.resetAt <= now()) {
      failures.delete(key);
      return null;
    }
    return entry || null;
  }

  const keysFor = (email, address) => [`email:${String(email || "").trim().toLowerCase()}`, `ip:${address || "unknown"}`];

  return {
    // Seconds until the caller may try again, or 0 when the attempt is allowed.
    retryAfter(email, address) {
      let wait = 0;
      for (const key of keysFor(email, address)) {
        const entry = current(key);
        if (entry && entry.count >= maxFailures) wait = Math.max(wait, Math.ceil((entry.resetAt - now()) / 1000));
      }
      return wait;
    },
    recordFailure(email, address) {
      for (const key of keysFor(email, address)) {
        const entry = current(key) || { count: 0, resetAt: now() + windowMs };
        entry.count += 1;
        failures.set(key, entry);
      }
    },
    // A correct password clears the count for that email (the address count is kept,
    // so one account's success can't be used to keep guessing at other accounts).
    recordSuccess(email) {
      failures.delete(keysFor(email)[0]);
    },
  };
}

module.exports = { createLoginLimiter, MAX_FAILURES, WINDOW_MS };
