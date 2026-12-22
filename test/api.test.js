import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { MongoClient } from "mongodb";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app.js";
import { prepare } from "../server/seed.js";

const client = new MongoClient(
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
  { serverSelectionTimeoutMS: 5000 },
);
const db = client.db("relay_test_" + randomUUID().replaceAll("-", ""));
const app = createApp(db, { password: "test-only-secret" });
const user = { name: "Maya Chen", password: "test-only-secret" };
const valid = {
  title: "Uploads failing",
  description: "HTTP 503 from the image uploader.",
  severity: "High",
  owner: "Jon Bell",
  service: "Storage",
};
const route = "/api/incidents";
const post = (agent, path, body) =>
  agent.post(path).set("X-Relay", "1").send(body);
const patch = (agent, id, body) =>
  agent
    .patch(route + "/" + id)
    .set("X-Relay", "1")
    .send(body);
async function login() {
  const agent = request.agent(app);
  await post(agent, "/api/session", user).expect(200);
  return agent;
}
let connected = false;
before(async () => {
  await client.connect();
  connected = true;
  await prepare(db, false);
});
after(async () => {
  try {
    if (db.databaseName.startsWith("relay_test_") && connected)
      await db.dropDatabase();
  } finally {
    await client.close();
  }
});
test("health checks Mongo and private requests require a session", async () => {
  await request(app).get("/api/health").expect(200, { ok: true });
  await request(app).get(route).expect(401);
  await request(app).post("/api/session").send(user).expect(403);
  await post(request(app), "/api/session", {
    ...user,
    password: "wrong",
  }).expect(401);
});
test("cookie flags, session restore and logout invalidation", async () => {
  const agent = request.agent(app);
  const result = await post(agent, "/api/session", user).expect(200);
  const cookie = result.headers["set-cookie"][0];
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  assert.equal((await agent.get("/api/session")).body.user, user.name);
  await agent.delete("/api/session").set("X-Relay", "1").expect(204);
  await request(app).get(route).set("Cookie", cookie.split(";")[0]).expect(401);
});
test("bad input does not create records", async () => {
  const agent = await login();
  const count = await db.collection("incidents").countDocuments();
  await post(agent, route, { ...valid, title: " " }).expect(422);
  await post(agent, route, { ...valid, owner: { $ne: null } }).expect(422);
  await agent
    .post(route)
    .type("json")
    .set("X-Relay", "1")
    .send("{")
    .expect(400);
  await patch(agent, "abc", {}).expect(400);
  await patch(agent, 999999, { type: "note", version: 1, note: "test" }).expect(
    404,
  );
  assert.equal(await db.collection("incidents").countDocuments(), count);
});
test("create, assign, annotate, resolve and reopen with persistent history", async () => {
  const agent = await login();
  const { body: record } = await post(agent, route, valid).expect(201);
  assert.ok(!record._id);
  const commands = [
    { type: "assign", owner: user.name },
    { type: "note", note: "Investigating affected region." },
    { type: "status", status: "Identified", note: "Full storage pool." },
    { type: "status", status: "Monitoring", note: "Pool expanded." },
    { type: "status", status: "Resolved", note: "Uploads healthy." },
    { type: "status", status: "Investigating", note: "Retries failed again." },
  ];
  for (const [i, command] of commands.entries()) {
    const { body } = await patch(agent, record.number, {
      version: i + 1,
      ...command,
    }).expect(200);
    assert.equal(body.version, i + 2);
    if (body.status === "Resolved") assert.ok(body.resolvedAt);
  }
  const stored = await db
    .collection("incidents")
    .findOne({ number: record.number });
  assert.equal(stored.history.length, 7);
  assert.equal(stored.owner, user.name);
  assert.equal(stored.resolvedAt, null);
  const other = await login();
  const { body } = await other.get(route).expect(200);
  assert.equal(
    body.items.find((i) => i.number === record.number).history.length,
    7,
  );
});
test("two concurrent writes produce one event and a conflict", async () => {
  const agent = await login();
  const { body } = await post(agent, route, valid).expect(201);
  const responses = await Promise.all(
    ["First", "Second"].map((note) =>
      patch(agent, body.number, { note, type: "note", version: 1 }),
    ),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const saved = await db
    .collection("incidents")
    .findOne({ number: body.number });
  assert.equal(saved.version, 2);
  assert.equal(saved.history.length, 2);
});
test("repeated startup leaves the workspace intact", async () => {
  const count = await db.collection("incidents").countDocuments();
  await prepare(db, true);
  assert.equal(await db.collection("incidents").countDocuments(), count);
});
