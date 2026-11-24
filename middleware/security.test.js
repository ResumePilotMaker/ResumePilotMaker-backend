import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../app.js";

const startServer = async (app) =>
  new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });

test("root, health, and security headers", async (t) => {
  const srv = await startServer(createApp({ checkDb: async () => {} }));
  t.after(() => srv.close());

  const rootRes = await fetch(`${srv.baseUrl}/`);
  assert.equal(rootRes.status, 200);
  const rootBody = await rootRes.json();
  assert.equal(rootBody.status, "ok");
  assert.equal(rootBody.service, "ResumePilot API");

  // Helmet + disabled x-powered-by
  assert.equal(rootRes.headers.get("x-powered-by"), null);
  assert.equal(rootRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(rootRes.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(rootRes.headers.get("cross-origin-resource-policy"), "cross-origin");

  const healthRes = await fetch(`${srv.baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthBody = await healthRes.json();
  assert.equal(healthBody.status, "ok");
  assert.equal(typeof healthBody.uptime, "number");
});

test("GET /ready verifies database connectivity and returns 503 when unreachable", async (t) => {
  const healthy = await startServer(createApp({ checkDb: async () => {} }));
  t.after(() => healthy.close());

  const okRes = await fetch(`${healthy.baseUrl}/ready`);
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.status, "ready");
  assert.equal(okBody.database, "connected");

  const unhealthy = await startServer(
    createApp({
      checkDb: async () => {
        throw new Error("ECONNREFUSED");
      },
    }),
  );
  t.after(() => unhealthy.close());

  const failRes = await fetch(`${unhealthy.baseUrl}/ready`);
  assert.equal(failRes.status, 503);
  const failBody = await failRes.json();
  assert.equal(failBody.status, "not_ready");
  assert.equal(failBody.database, "disconnected");
});

test("malformed JSON returns 400 and oversized payloads return 413 cleanly", async (t) => {
  const srv = await startServer(
    createApp({
      checkDb: async () => {},
      jsonLimit: "10kb",
    }),
  );
  t.after(() => srv.close());

  const badJsonRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email": "broken"',
  });
  assert.equal(badJsonRes.status, 400);
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonBody.success, false);
  assert.equal(badJsonBody.message, "Invalid JSON payload");

  const hugeRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "a@b.com", password: "x".repeat(20_000) }),
  });
  assert.equal(hugeRes.status, 413);
  const hugeBody = await hugeRes.json();
  assert.equal(hugeBody.success, false);
  assert.equal(hugeBody.message, "Request payload is too large");
});

test("default JSON limit accepts payloads larger than Express 100kb default (e.g. 150kb avatar)", async (t) => {
  const srv = await startServer(createApp({ checkDb: async () => {} }));
  t.after(() => srv.close());

  // Unauthenticated PUT /api/users/me parses JSON first (401), proving 150kb is not rejected with 413.
  const res = await fetch(`${srv.baseUrl}/api/users/me`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ avatar_url: "a".repeat(150_000) }),
  });
  assert.equal(res.status, 401);
});

test("unexpected Multer upload field returns 400 instead of 500", async (t) => {
  const srv = await startServer(createApp({ checkDb: async () => {} }));
  t.after(() => srv.close());

  const form = new FormData();
  form.append(
    "wrongFieldName",
    new Blob(["%PDF-1.4 sample"], { type: "application/pdf" }),
    "cv.pdf",
  );
  const res = await fetch(`${srv.baseUrl}/api/career/analyse-file`, {
    method: "POST",
    body: form,
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
});

test("rate limiters enforce 429 with Retry-After + CORS headers and skip OPTIONS", async (t) => {
  const srv = await startServer(
    createApp({
      checkDb: async () => {},
      rateLimits: {
        windowMs: 60_000,
        authMax: 2,
        passwordMax: 2,
        analyseMax: 2,
      },
    }),
  );
  t.after(() => srv.close());

  // OPTIONS preflight must not consume quota
  const optRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
    method: "OPTIONS",
    headers: { Origin: "http://localhost:5173" },
  });
  assert.equal(optRes.status, 204);

  const loginCall = () =>
    fetch(`${srv.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ email: "invalid-email", password: "" }),
    });

  const first = await loginCall();
  assert.equal(first.status, 400);
  assert.equal(first.headers.get("ratelimit-limit"), "2");
  assert.equal(first.headers.get("ratelimit-remaining"), "1");

  const second = await loginCall();
  assert.equal(second.status, 400);
  assert.equal(second.headers.get("ratelimit-remaining"), "0");

  const third = await loginCall();
  assert.equal(third.status, 429);
  assert.ok(Number(third.headers.get("retry-after")) >= 1);
  assert.equal(third.headers.get("access-control-allow-origin"), "http://localhost:5173");
  const thirdBody = await third.json();
  assert.equal(thirdBody.success, false);
  assert.match(thirdBody.message, /too many/i);

  // Separate limiter bucket for CV analyse
  const analyseCall = () =>
    fetch(`${srv.baseUrl}/api/career/analyse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: "not-an-object" }),
    });

  assert.equal((await analyseCall()).status, 400);
  assert.equal((await analyseCall()).status, 400);
  assert.equal((await analyseCall()).status, 429);
});
