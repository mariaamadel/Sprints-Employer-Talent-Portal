# Sprints Talent Showcase Platform

An employer-facing portal for the Sprints graduate cohort. Employer partners can search verified learner
profiles by skill, track, availability and grader score, open a full profile with portfolio projects, move a
candidate through a hiring pipeline and send an interview request. The application replaces the spreadsheet and
email process the Employer Partnerships team uses today.

This is the graduation project for the Sprints Full-stack Development intermediate track. It is a local build:
there is no cloud deployment and no AWS account behind it.

## Stack

| Layer | Technology |
| --- | --- |
| Presentation | React 18 single page application, React Router 6, Vite build |
| Application | Node 22, Express 4, custom middleware for logging, validation and errors |
| Data | MongoDB 8 through the official Node driver |
| Static serving | Node `http`, `fs` and `path` in a native server, then `express.static` in the API |
| Test and evidence | A test script that starts a real database and drives the API over HTTP, plus Chrome driven over the DevTools protocol for the UI checks |

## Repository layout

```
sprints-talent-showcase/
  client/                 React single page application
    src/api/              one async fetch wrapper for every request
    src/components/       presentational components and the uncontrolled search form
    src/pages/            dashboard, learner profile, employer settings
    vite.config.js        dev server on 5173 with an /api proxy to 4000
  server/
    app.js                Express application, routes, static serving, SPA fallback
    server.js             process entry point, database connection, graceful shutdown
    vanilla-server.js     native http server serving the same build
    config/env.js         reads .env with the core fs and path modules
    db/mongo.js           connection pool and index definitions
    lib/legacyParser.js   tolerant CSV parser for the legacy export
    lib/talentQuery.js    map, filter and reduce ranking and faceting
    middleware/           request logger, JSON validator, central error handler
    routes/               learner and employer endpoints
    seed/seed.js          ingestion job
  scripts/
    dev-mongo.js          starts a real local MongoDB for development
    test-suite.js         end to end API tests with measured latency
    benchmark.js          index behaviour on a 5,000 record synthetic collection
    capture-ui.js         Chrome walkthrough of the three views, with screenshots
    ingestion-test.js     parser run over a deliberately messy CSV
  data/                   starter assets and the JSON evidence each script writes
  docs/                   report, screenshots and supporting documents
```

## Prerequisites

- Node 22 and npm 10
- MongoDB 7 or later, either local or a connection string you already have

The development helper `npm run db:local` downloads a MongoDB binary through the `mongodb-memory-server`
package and runs it on port 27017, so a machine without MongoDB installed can still run everything.

## Setup

```bash
npm install
cp .env.example .env          # adjust the connection string if you are not using the local helper
npm run db:local              # terminal 1, prints the URI it is listening on
npm run seed                  # loads data/legacy_learners_data.csv into MongoDB
npm run build:client          # builds the React application into client/dist
npm start                     # API and built client on http://127.0.0.1:4000
```

Open http://127.0.0.1:4000 for the employer dashboard. The demo employer is `EMP-001`.

To run the client with hot reload instead, keep the API on 4000 and run `npm run dev:client`, then open
http://127.0.0.1:5173. The Vite dev server proxies `/api` to the API, so the two tiers stay on separate ports.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run db:local` | Starts a real MongoDB on port 27017 using the downloaded binary |
| `npm run seed` | Parses the legacy CSV and upserts learners, projects and the demo employer |
| `npm run build:client` | Production build of the React application |
| `npm start` | Express API plus the built client on port 4000 |
| `npm run dev:client` | Vite dev server on port 5173 |
| `npm run serve:native` | Native `http` server on port 4001, serving the same build |
| `npm test` | End to end API run with assertions and latency measurement |
| `npm run benchmark` | Same query shapes against a 5,030 record collection, with `explain` output |

The test, benchmark and UI scripts each start their own MongoDB instance and clean up after themselves, so
they do not touch the database you seeded for development.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service and database health |
| GET | `/api/stats` | Cohort totals for the dashboard headline cards |
| GET | `/api/learners` | Search and filter candidates (`skills`, `skillMode`, `track`, `availability`, `minScore`, `q`, `sort`, `page`, `limit`) |
| GET | `/api/learners/facets` | Filter options with counts |
| GET | `/api/learners/:learnerId` | Full profile with portfolio projects and status history |
| PUT | `/api/learners/:learnerId/status` | Move a candidate to another pipeline stage |
| GET | `/api/employers/:employerId` | Employer profile, settings and recent interview requests |
| PUT | `/api/employers/:employerId/settings` | Save employer settings |
| POST | `/api/interview-requests` | Create an interview request and mark the learner as interviewing |
| GET | `/api/interview-requests` | List requests, optionally by employer |

Every error response uses the shape `{ "error": { "message": "...", "status": 400, "requestId": "...", "details": [...] } }`.
Validation failures list each field and the problem with it.

## Data notes

- The learner records come from `data/legacy_learners_data.csv`, 30 rows, and every field in the file is loaded.
- The CSV carries no project records, so the seed script creates one sample project per learner from a track
  template and marks it `source: "derived-template"`. The profile page says so on the record itself.
- The kickoff deck mentions a 500 profile JSON dataset and a scaffold archive. Neither was supplied with this
  engagement, so the CSV is the only learner source used.
- The discovery call recording is present and contains speech, but the speaker describes a different
  engagement (an agentic AI bootcamp with LangGraph and automated Python grading). Its requirements are not
  applied to this project. The written brief and the kickoff deck are the sources used.
- No cloud environment was available, so nothing here is deployed. The build runs locally and the report says
  what a deployment would need.

## What is measured, and where the numbers come from

- `data/test-results.json`: every API case, pass or fail, plus latency over 300 requests.
- `data/benchmark-results.json`: query timings and `explain` output on a 5,030 record collection.
- `data/ui-check.json`: the Chrome walkthrough, including how many API requests each view made.
- `data/seed-report.json`: ingestion counters for the real CSV.
- `data/ingestion-test-results.json`: parser behaviour on a deliberately broken CSV.
- `docs/screenshots/`: the five screenshots the walkthrough captured.

Re-running the scripts regenerates each file. The report quotes these files rather than retyped numbers.
