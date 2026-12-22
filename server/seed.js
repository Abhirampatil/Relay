import { initialRecord, makeChange, operators } from "./domain.js";

const samples = [
  [
    "Checkout requests timing out",
    "Payments",
    "Critical",
    1,
    4,
    "Card authorizations take over ten seconds for some customers.",
  ],
  [
    "Elevated latency on public endpoints",
    "API Gateway",
    "High",
    0,
    12,
    "Requests from the Mumbai region exceed the latency target.",
  ],
  [
    "Delayed verification emails",
    "Notifications",
    "Medium",
    3,
    26,
    "Verification email delivery is running about five minutes behind.",
  ],
  [
    "Intermittent sign-in failures",
    "Identity",
    "High",
    2,
    41,
    "Some returning customers have to sign in twice after renewing their session.",
  ],
  [
    "Stale results after catalog updates",
    "Search",
    "Medium",
    -1,
    63,
    "Updated product names can take several minutes to appear.",
  ],
  [
    "Slow uploads for large files",
    "Storage",
    "Low",
    0,
    95,
    "Files above 25 MB are taking twice as long to upload.",
  ],
  [
    "Webhook retries backing up",
    "Payments",
    "Medium",
    1,
    165,
    "The delivery queue is growing for invoice acknowledgement events.",
  ],
  [
    "Search index falling behind",
    "Search",
    "Low",
    2,
    203,
    "The indexing job missed the latest batch of category changes.",
  ],
  [
    "Missing receipts for refunds",
    "Notifications",
    "High",
    3,
    350,
    "Refund confirmations were missing from outgoing mail.",
  ],
  [
    "Image preview delays",
    "Storage",
    "Low",
    0,
    670,
    "Preview workers are processing old thumbnails first.",
  ],
  [
    "Session refresh errors",
    "Identity",
    "High",
    1,
    780,
    "Several customers reported an unexpected sign-out during checkout.",
  ],
  [
    "Rate limits applied too early",
    "API Gateway",
    "Medium",
    2,
    1090,
    "Partners hit the throttle before reaching their daily allowance.",
  ],
];
const findings = [
  "",
  "A slow upstream pool is holding connections open.",
  "One delivery worker stopped processing its queue.",
  "Failing requests all used the old token cache.",
  "",
  "",
  "A burst of retries saturated the delivery workers.",
  "The last scheduled job lost its lease.",
  "A template change blocked refund emails.",
  "The preview queue has too few workers.",
  "A service instance has stale signing configuration.",
  "A cache key was shared by two clients.",
];
const fixes = [
  "",
  "",
  "Restarted the worker. Watching delivery lag.",
  "Rolled out the cache correction to all instances.",
  "",
  "",
  "Reduced retry concurrency. Checking queue depth.",
  "Restarted indexing from the last successful batch.",
  "Restored the previous template and replayed delayed mail.",
  "Added a worker and cleared the queue.",
  "Refreshed the affected instance and rotated traffic back.",
  "Separated the counters and reset the affected quotas.",
];

export async function prepare(db, seedDemo) {
  const records = db.collection("incidents");
  await records.createIndex({ number: 1 }, { unique: true });
  await records.createIndex({ updatedAt: -1 });
  await db
    .collection("sessions")
    .createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  const counter = await db
    .collection("counters")
    .updateOne(
      { _id: "incident" },
      { $setOnInsert: { value: seedDemo ? 1042 : 1000 } },
      { upsert: true },
    );
  if (!seedDemo || !counter.upsertedCount) return;
  const now = Date.now();
  const rows = samples.map(
    ([title, service, severity, who, age, description], i) => {
      const owner = operators[who] || "Unassigned";
      const actor = operators[who] || operators[0];
      const steps = [
        ["Identified", findings[i]],
        ["Monitoring", fixes[i]],
        [
          "Resolved",
          i >= 7
            ? "Confirmed normal operation after 30 minutes of observation."
            : "",
        ],
      ].filter(([, note]) => note);
      const when = () =>
        new Date(now - (age + steps.length * (7 + ((i * 11) % 25))) * 60000);
      const record = initialRecord(
        { title, service, severity, owner, description },
        1042 - i,
        actor,
        when(),
      );
      while (steps.length) {
        const [status, note] = steps.shift();
        const update = makeChange(
          record,
          { type: "status", version: record.version, status, note },
          actor,
          when(),
        );
        Object.assign(record, update.$set);
        record.version++;
        record.history.push(update.$push.history);
      }
      return record;
    },
  );
  await records.insertMany(rows);
}
