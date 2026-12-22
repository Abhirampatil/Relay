import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeChange,
  initialRecord,
  changeSchema,
  createSchema,
} from "../server/domain.js";
const actor = "Maya Chen";
const valid = {
  title: "Order timeouts",
  description: "Most requests exceed 5 seconds.",
  severity: "Critical",
  service: "Payments",
  owner: actor,
};
const row = initialRecord(valid, 1001, actor);

test("trims a valid title and rejects client-supplied system fields", () => {
  assert.equal(
    createSchema.parse({ ...valid, title: "  Order timeouts  " }).title,
    valid.title,
  );
  assert.throws(() => createSchema.parse({ ...valid, history: [] }));
});
test("rejects blank text and unsupported service values", () => {
  for (const patch of [
    { title: "     " },
    { description: "short" },
    { service: "Billing" },
    { severity: "P0" },
  ])
    assert.equal(createSchema.safeParse({ ...valid, ...patch }).success, false);
});
test("requires an explanation when resolving", () => {
  assert.throws(() =>
    changeSchema.parse({
      type: "status",
      status: "Resolved",
      version: 1,
      note: "  ",
    }),
  );
});
test("new records start with a declaration and a version", () => {
  assert.equal(row.status, "Investigating");
  assert.equal(row.version, 1);
  assert.equal(row.history[0].actor, actor);
});
test("illegal jumps are rejected", () => {
  assert.throws(
    () =>
      makeChange(
        row,
        { type: "status", version: 1, status: "Monitoring", note: "No reason" },
        actor,
      ),
    { status: 422 },
  );
});
test("reopening clears the resolution date", () => {
  const cmd = {
    type: "status",
    version: 1,
    status: "Investigating",
    note: "Observed the same symptom.",
  };
  const update = makeChange(
    { ...row, status: "Resolved", resolvedAt: new Date() },
    cmd,
    actor,
  );
  assert.equal(update.$set.resolvedAt, null);
  assert.equal(update.$push.history.action, "Reopened the incident");
});
test("refuses an outdated update and the same owner", () => {
  assert.throws(
    () => makeChange(row, { type: "assign", version: 1, owner: actor }, actor),
    { status: 422 },
  );
  assert.throws(
    () => makeChange(row, { type: "note", version: 2, note: "Late" }, actor),
    { status: 409 },
  );
});
