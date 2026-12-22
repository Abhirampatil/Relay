import { MongoClient } from "mongodb";
import { createApp } from "./app.js";
import { prepare } from "./seed.js";

const client = new MongoClient(
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/relay",
  { serverSelectionTimeoutMS: 5000 },
);
try {
  await client.connect();
  const db = client.db();
  await prepare(db, process.env.SEED_DEMO !== "false");
  const port = Number(process.env.PORT || 8080);
  const app = createApp(db, {
    password: process.env.RELAY_PASSWORD,
    secure: process.env.SECURE_COOKIE === "true",
  });
  const server = app.listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log("Relay ready on port " + port),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      server.close(() => client.close());
    });
} catch (err) {
  console.error(
    "Startup failed. Check MongoDB availability and MONGODB_URI.",
    err.name,
  );
  await client.close();
  process.exitCode = 1;
}
