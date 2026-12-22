import { z } from "zod";

export const services = [
  "Payments",
  "API Gateway",
  "Identity",
  "Search",
  "Notifications",
  "Storage",
];
export const operators = ["Abhiram Patil", "Maya Chen", "Jon Bell", "Isha Rao"];
export const levels = ["Critical", "High", "Medium", "Low"];
export const transitions = {
  Investigating: ["Identified", "Resolved"],
  Identified: ["Monitoring", "Investigating", "Resolved"],
  Monitoring: ["Resolved", "Investigating"],
  Resolved: ["Investigating"],
};

const text = (min, max) => z.string().trim().min(min).max(max);
const owner = z.enum([...operators, "Unassigned"]);
export const loginSchema = z.strictObject({
  name: z.enum(operators),
  password: z.string().max(128).default(""),
});
export const createSchema = z.strictObject({
  title: text(5, 100),
  description: text(10, 1200),
  service: z.enum(services),
  severity: z.enum(levels),
  owner,
});
const version = z.int().positive();
export const changeSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("note"), version, note: text(1, 600) }),
  z.strictObject({ type: z.literal("assign"), version, owner }),
  z.strictObject({
    type: z.literal("status"),
    version,
    status: z.enum(Object.keys(transitions)),
    note: text(5, 600),
  }),
]);

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function initialRecord(data, number, actor, now = new Date()) {
  return {
    ...data,
    number,
    status: "Investigating",
    version: 1,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        actor,
        at: now,
        action: "Declared the incident",
        note: data.description,
      },
    ],
  };
}

// One update command writes both the current state and its audit event.
export function makeChange(current, command, actor, now = new Date()) {
  if (current.version !== command.version)
    throw new Problem(
      409,
      "This incident changed. Review the latest timeline and try again.",
    );
  if (current.history.length >= 200)
    throw new Problem(409, "This incident has reached its timeline limit.");
  const fields = { updatedAt: now };
  let action;
  if (command.type === "status") {
    if (!transitions[current.status].includes(command.status))
      throw new Problem(422, "Invalid status transition.");
    fields.status = command.status;
    fields.resolvedAt = command.status === "Resolved" ? now : null;
    action =
      current.status === "Resolved"
        ? "Reopened the incident"
        : "Marked as " + command.status.toLowerCase();
  } else if (command.type === "assign") {
    if (command.owner === current.owner)
      throw new Problem(422, "Choose a different responder.");
    fields.owner = command.owner;
    action =
      command.owner === "Unassigned"
        ? "Removed the assignment"
        : "Assigned to " + command.owner;
  } else {
    action = "Added a note";
  }
  const event = { actor, at: now, action, note: command.note || "" };
  return { $set: fields, $inc: { version: 1 }, $push: { history: event } };
}
