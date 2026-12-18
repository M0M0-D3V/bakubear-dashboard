process.env.NODE_ENV = "test";
import assert from "node:assert/strict";
import { test } from "node:test";
import request from "supertest";

// Fake Adafruit so the test never hits the internet
globalThis.fetch = async () => new Response("[]", { status: 200 });

const { app } = await import("./index.js");

test("GET /api/events returns JSON", async () => {
  const res = await request(app).get("/api/events");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"] ?? "", /json/);
  assert.ok(Array.isArray(res.body));
});

test("GET /api/status returns mode, volume, and lastSeen", async () => {
  const res = await request(app).get("/api/status");
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "whisper");
  assert.equal(res.body.volume, 25);
  assert.ok("lastSeen" in res.body);
});

test("POST /api/control updates state and rejects bad input", async () => {
  const ok = await request(app).post("/api/control").send({ mode: "normal", volume: 80 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.mode, "normal");
  assert.equal(ok.body.volume, 80);

  const muted = await request(app).post("/api/control").send({ mode: "muted" });
  assert.equal(muted.status, 200);
  assert.equal(muted.body.volume, 0);

  const badMode = await request(app).post("/api/control").send({ mode: "loud" });
  assert.equal(badMode.status, 400);

  const badVol = await request(app).post("/api/control").send({ volume: 150 });
  assert.equal(badVol.status, 400);
});