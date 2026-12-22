# Relay

An incident desk for small on-call teams. When an outage crosses a shift boundary, the next responder needs the impact, the owner and the actions already taken. Relay keeps them together and exports a plain-text handover.

![Incident desk](docs/desk.png)

## Run with Docker Compose

Install Docker Engine and Compose v2. From the directory containing compose.yaml run

```sh
docker compose up --build
```

Open http://localhost:8080 and choose **Open workspace**. The first run inserts 12 fictional incidents. No keys, passwords or cloud services are required. The app binds to loopback. Stop with Ctrl+C and run `docker compose down` to remove containers while retaining the data volume.

## Run without Docker

Use Node.js 24, npm and a local MongoDB 7 server listening on port 27017. For a different database, copy .env.example to .env and change MONGODB_URI including the database name.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:8080. Rebuild after frontend changes. If startup fails, check MongoDB connectivity and whether another service occupies port 8080.

## Try the workflow

1. Choose a responder, open the desk and filter by Critical. Select INC-1042.
2. Add an investigation note. Reassign the incident to another responder.
3. Change status to Identified, Monitoring and then Resolved. Include a reason each time. A recurrence can reopen an incident.
4. Download the handover. Its timestamps use UTC. Check Activity for the latest changes or select a service to see its incidents.
5. Open the same incident in two tabs. Submit a note in one, then another in the stale tab. Review the refreshed history before retrying. The second draft stays available.

[Profile selection](docs/entry.png) · [Timeline](docs/timeline.png) · [Resolution](docs/resolved.png) · [Mobile](docs/mobile.png) · [Recorded walkthrough](docs/demo.webm)

## Architecture

React and Vite build the browser interface. Express serves the build and same-origin JSON endpoints. Node uses the official MongoDB driver. Zod validates input and rejects unexpected fields.

| Location | Responsibility |
| --- | --- |
| src/main.jsx and api.js | Session state, requests, refresh and error handling |
| src/board.jsx | Search by title, incident ID, service or owner. Filter, paginate and calculate metrics |
| src/forms.jsx and handover.js | Create, update and export an incident |
| server/app.js | HTTP routes, session checks and conditional writes |
| server/domain.js | Input schemas, allowed transitions and event construction |
| server/seed.js | Indexes, sequence counter and first-run data |

Each incident holds its history. A single conditional update checks the current version, changes fields, increments the version and appends an event. If another writer got there first, the API returns 409. This design works with standalone MongoDB. A separate atomic counter assigns incident numbers. Failed inserts can leave gaps.

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/health | MongoDB connectivity |
| GET | /api/session | Current profile and allowed options |
| POST, DELETE | /api/session | Create or revoke an eight-hour cookie session |
| GET | /api/incidents | Latest 100 updated records |
| POST | /api/incidents | Create an investigating incident, 201 |
| PATCH | /api/incidents/:number | Apply note, assign or status command with the current version |

The client sends X-Relay with value 1 on writes. Sessions use HttpOnly, SameSite=Strict cookies. The server stores a digest of the random session token and checks expiry on each private request. Invalid input returns 422, unknown records return 404 and missing sessions return 401.

## Tests

Run the API and domain tests with Compose while Mongo is running.

```sh
docker compose --profile test run --build --rm checks
```

For the full suite use local Node and MongoDB, with the frontend built as above.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The API tests create a randomly named test database and remove it on completion. Browser tests start a separate app on port 8190 and leave a randomly named relay_browser_ database for inspection. GitHub Actions runs both suites on pushes and pull requests.

Recorded local run with Node 24, MongoDB 7.0.14 and Chromium 161 — [7 unit and 6 API tests](docs/backend-tests.txt) and [5 browser workflows](docs/browser-tests.txt) passed.

## Design limits

- Local evaluation uses a shared workspace with four selectable profiles. Anyone with access can act as any responder. RELAY_PASSWORD adds a shared gate. Production would need individual identities, access controls and HTTPS. Use synthetic records only.
- Use Refresh to pick up other responders’ changes. The desk computes metrics across the latest 100 incidents before filtering. Monitoring counts toward active. Average resolution measures creation to last resolution for currently resolved incidents.
- Each incident supports 200 events. Activity shows the latest 50 across loaded incidents. There is no deletion, automated alert ingestion or paging integration.

## AI development experience

Codex assisted with implementation, tests and documentation. Code0 was installed separately for setup checks. Its interactive review of Relay is still pending. The following are planned verification tasks.

| Task | Independent check |
| --- | --- |
| Trace incident creation | Compare the form and API call with createSchema and the MongoDB insert |
| Review simultaneous updates | Inspect the conditional write and run the concurrent-write test |
| Review status validation | Compare the transition table with the illegal-jump and reopening tests |
