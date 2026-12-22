import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import {
  operators,
  levels,
  services,
  transitions,
  loginSchema,
  createSchema,
  changeSchema,
  initialRecord,
  makeChange,
  Problem,
} from "./domain.js";

const digest = (value) => createHash("sha256").update(value).digest();
const tokenKey = (req) =>
  digest(
    req.headers.cookie?.match(/(?:^|; *)relay=([a-f0-9]{64})(?:;|$)/)?.[1] ||
      "",
  ).toString("hex");
const fields = { _id: 0 };

export function createApp(db, { password = "", secure = false } = {}) {
  const app = express();
  const sessions = db.collection("sessions");
  const incidents = db.collection("incidents");
  const api = express.Router();
  const cookie = { httpOnly: true, sameSite: "strict", secure, path: "/" };
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { "upgrade-insecure-requests": secure ? [] : null },
      },
    }),
  );
  app.use("/api", api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("X-Relay") !== "1")
      throw new Problem(403, "Send changes through the Relay workspace.");
    next();
  });
  api.use(express.json({ limit: "12kb" }));
  api.get("/health", async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ ok: true });
  });
  api.get("/session", async (req, res) => {
    const session = await sessions.findOne({
      _id: tokenKey(req),
      expires: { $gt: new Date() },
    });
    res.json({
      user: session?.name || null,
      locked: Boolean(password),
      operators,
      levels,
      services,
      transitions,
    });
  });
  const throttle = rateLimit({
    windowMs: 60000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { error: "Too many attempts. Please wait a minute." },
  });
  api.post("/session", throttle, async (req, res) => {
    const data = loginSchema.parse(req.body);
    if (password && !timingSafeEqual(digest(password), digest(data.password)))
      throw new Problem(401, "Check your workspace password.");
    const token = randomBytes(32).toString("hex");
    const ttl = 8 * 3600 * 1000;
    await sessions.deleteOne({ _id: tokenKey(req) });
    await sessions.insertOne({
      _id: digest(token).toString("hex"),
      name: data.name,
      expires: new Date(Date.now() + ttl),
    });
    res
      .cookie("relay", token, { ...cookie, maxAge: ttl })
      .json({ user: data.name });
  });
  api.delete("/session", async (req, res) => {
    await sessions.deleteOne({ _id: tokenKey(req) });
    res.clearCookie("relay", cookie).sendStatus(204);
  });
  api.use(async (req, res, next) => {
    const session = await sessions.findOne({
      _id: tokenKey(req),
      expires: { $gt: new Date() },
    });
    if (!session) throw new Problem(401, "Session expired. Sign in again.");
    res.locals.actor = session.name;
    next();
  });
  api.get("/incidents", async (req, res) => {
    // Small-team view. The client filters the latest 100 records.
    const items = await incidents
      .find({}, { projection: fields })
      .sort({ updatedAt: -1 })
      .limit(100)
      .toArray();
    res.json({ items });
  });
  api.post("/incidents", async (req, res) => {
    const data = createSchema.parse(req.body);
    const counter = await db
      .collection("counters")
      .findOneAndUpdate(
        { _id: "incident" },
        { $inc: { value: 1 } },
        { returnDocument: "after" },
      );
    const record = initialRecord(data, counter.value, res.locals.actor);
    await incidents.insertOne({ ...record });
    res.status(201).json(record);
  });
  api.patch("/incidents/:number", async (req, res) => {
    if (!/^\d{1,9}$/.test(req.params.number))
      throw new Problem(400, "Invalid incident number.");
    const number = Number(req.params.number);
    const command = changeSchema.parse(req.body);
    const current = await incidents.findOne({ number });
    if (!current) throw new Problem(404, "Incident not found.");
    const update = makeChange(current, command, res.locals.actor);
    const result = await incidents.findOneAndUpdate(
      { number, version: command.version },
      update,
      { returnDocument: "after", projection: fields },
    );
    if (!result)
      throw new Problem(
        409,
        "Another responder updated this incident. Review it before retrying.",
      );
    res.json(result);
  });
  api.use((req, res) => res.status(404).json({ error: "Unknown API route." }));
  app.use(express.static(fileURLToPath(new URL("../dist", import.meta.url))));
  app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
      const problem = err.issues[0];
      return res
        .status(422)
        .json({
          error: (problem.path.join(".") || "Input") + " — " + problem.message,
        });
    }
    if (err instanceof Problem)
      return res.status(err.status).json({ error: err.message });
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "Malformed JSON." });
    if (err.type === "entity.too.large")
      return res.status(413).json({ error: "Request too large." });
    console.error("Request failed:", err.name, err.code || "");
    res
      .status(503)
      .json({ error: "Service unavailable. Please retry shortly." });
  });
  return app;
}
