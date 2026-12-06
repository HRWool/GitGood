// Sprint 3 security fix: repeated failed sign-ins are locked out (McCumber's Cube concern S1).
// These tests need no database: a fake Prisma client answers "no such student".
const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../server/app");
const { createLoginLimiter } = require("../server/login-limiter");

const noStudents = { student: { findUnique: async () => null } };

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

test("the limiter allows attempts until the fifth failure, then asks the caller to wait", () => {
  const clock = fakeClock();
  const limiter = createLoginLimiter({ maxFailures: 5, windowMs: 60_000, now: clock.now });
  for (let i = 0; i < 4; i += 1) limiter.recordFailure("ava@charlotte.edu", "1.1.1.1");
  assert.equal(limiter.retryAfter("ava@charlotte.edu", "1.1.1.1"), 0);
  limiter.recordFailure("ava@charlotte.edu", "1.1.1.1");
  assert.equal(limiter.retryAfter("ava@charlotte.edu", "1.1.1.1"), 60);
});

test("a lockout ends when the window passes", () => {
  const clock = fakeClock();
  const limiter = createLoginLimiter({ maxFailures: 2, windowMs: 60_000, now: clock.now });
  limiter.recordFailure("ava@charlotte.edu", "1.1.1.1");
  limiter.recordFailure("ava@charlotte.edu", "1.1.1.1");
  assert.ok(limiter.retryAfter("ava@charlotte.edu", "1.1.1.1") > 0);
  clock.advance(60_001);
  assert.equal(limiter.retryAfter("ava@charlotte.edu", "1.1.1.1"), 0);
});

test("the email is locked from any address, and email case does not matter", () => {
  const limiter = createLoginLimiter({ maxFailures: 2, windowMs: 60_000 });
  limiter.recordFailure("Ava@Charlotte.edu", "1.1.1.1");
  limiter.recordFailure("ava@charlotte.edu", "2.2.2.2");
  assert.ok(limiter.retryAfter("ava@charlotte.edu", "3.3.3.3") > 0);
});

test("one address guessing many accounts is locked too", () => {
  const limiter = createLoginLimiter({ maxFailures: 3, windowMs: 60_000 });
  ["a", "b", "c"].forEach((name) => limiter.recordFailure(`${name}@charlotte.edu`, "6.6.6.6"));
  assert.ok(limiter.retryAfter("d@charlotte.edu", "6.6.6.6") > 0);
  assert.equal(limiter.retryAfter("d@charlotte.edu", "7.7.7.7"), 0);
});

test("a correct password clears that email's failures", () => {
  const limiter = createLoginLimiter({ maxFailures: 2, windowMs: 60_000 });
  limiter.recordFailure("ava@charlotte.edu", "1.1.1.1");
  limiter.recordSuccess("ava@charlotte.edu");
  limiter.recordFailure("ava@charlotte.edu", "2.2.2.2");
  assert.equal(limiter.retryAfter("ava@charlotte.edu", "3.3.3.3"), 0);
});

test("API: the sixth wrong password in a row gets 429 with Retry-After", async () => {
  const server = createServer(noStudents, { loginLimiter: createLoginLimiter({ maxFailures: 5, windowMs: 15 * 60_000 }) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/auth/login`;
  const attempt = () => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "ava@charlotte.edu", password: "guess" }),
  });
  try {
    for (let i = 0; i < 5; i += 1) assert.equal((await attempt()).status, 401);
    const locked = await attempt();
    assert.equal(locked.status, 429);
    assert.equal(locked.headers.get("retry-after"), "900");
    assert.match((await locked.json()).error, /Too many failed sign-in attempts/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
