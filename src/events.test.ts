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