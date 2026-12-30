const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createRateLimiter } = require("../src/middleware/rateLimit.middleware");

function request(limiter, req) {
  const headers = {};
  let allowed = false;
  const res = {
    code: 200, setHeader(n, v) { headers[n] = v; },
    status(code) { this.code = code; return this; }, json() { return this; },
  };
  limiter(req, res, () => { allowed = true; });
  return { allowed, code: res.code, headers };
}

test("limits requests and returns retry headers; resets after window", () => {
  let time = 0;
  const limit = createRateLimiter({ max: 2, windowMs: 1000, now: () => time });
  assert.equal(request(limit, { ip: "a" }).allowed, true);
  assert.equal(request(limit, { ip: "a" }).headers["RateLimit-Remaining"], "0");
  const blocked = request(limit, { ip: "a" });
  assert.equal(blocked.code, 429);
  assert.equal(blocked.headers["Retry-After"], "1");
  time = 1000;
  assert.equal(request(limit, { ip: "a" }).allowed, true);
});

test("identities remain independent, including authenticated users behind the same IP", () => {
  const limit = createRateLimiter({ max: 1, windowMs: 1000, key: req => req.user?.id });
  assert.equal(request(limit, { ip: "shared", user: { id: "a" } }).allowed, true);
  assert.equal(request(limit, { ip: "shared", user: { id: "a" } }).code, 429);
  assert.equal(request(limit, { ip: "shared", user: { id: "b" } }).allowed, true);
  assert.equal(request(limit, { ip: "shared" }).code, 403);
});

test("bounded store never evicts active limits; admits new clients after expiry", () => {
  let time = 0;
  const limit = createRateLimiter({ max: 1, windowMs: 1000, capacity: 1, now: () => time });
  assert.equal(request(limit, { ip: "a" }).allowed, true);
  assert.equal(request(limit, { ip: "b" }).code, 429);
  assert.equal(request(limit, { ip: "a" }).code, 429);
  time = 1000;
  assert.equal(request(limit, { ip: "b" }).allowed, true);
});

test("invalid limiter configuration fails immediately", () => {
  assert.throws(() => createRateLimiter({ max: 0, windowMs: 1000 }), /positive integers/);
});
