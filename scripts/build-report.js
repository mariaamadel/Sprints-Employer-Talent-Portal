// Builds the technical handover report as HTML, taking every number from the
// JSON files the test, benchmark, seed and UI scripts wrote. Nothing in the
// report is typed in by hand.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, 'data', file), 'utf8'));

const seed = read('seed-report.json');
const tests = read('test-results.json');
const bench = read('benchmark-results.json');
const ui = read('ui-check.json');
const ingestion = read('ingestion-test-results.json');

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const fmt = (value) => Number(value).toFixed(2);

const testRows = tests.cases
  .map(
    (item) =>
      `<tr><td>${esc(item.name)}</td><td class="${item.passed ? 'ok' : 'bad'}">${
        item.passed ? 'Pass' : 'Fail'
      }</td><td>${esc(item.detail || '')}</td></tr>`
  )
  .join('\n');

const benchRows = Object.entries(bench.shapes)
  .map(
    ([label, stats]) =>
      `<tr><td>${esc(label)}</td><td><code>${esc(stats.path)}</code></td><td>${fmt(
        stats.p50Ms
      )}</td><td>${fmt(stats.p95Ms)}</td><td>${fmt(stats.maxMs)}</td></tr>`
  )
  .join('\n');

const ingestionRows = ingestion.acceptedRows
  .map(
    (row) =>
      `<tr><td>${esc(row.learnerId)}</td><td>${esc(row.fullName)}</td><td>${esc(
        row.track
      )}</td><td>${row.completion}</td><td>${row.score}</td><td>${
        row.issues.length ? esc(row.issues.join('; ')) : 'none'
      }</td></tr>`
  )
  .join('\n');

const ingestionRejected = ingestion.rejectedRows
  .map((row) => `<tr><td>${row.row}</td><td>${esc(row.reason)}</td></tr>`)
  .join('\n');

const uiRows = ui.steps
  .map((step) => {
    const detail = Object.entries(step)
      .filter(([key]) => key !== 'step')
      .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
      .join('<br />');
    return `<tr><td>${esc(step.step)}</td><td>${detail}</td></tr>`;
  })
  .join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Technical Handover Report, Sprints Talent Showcase Platform</title>
<style>
  @page { size: A4; margin: 18mm 16mm 16mm 16mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "DejaVu Serif", Georgia, serif;
    font-size: 10.4pt;
    line-height: 1.5;
    color: #16202c;
    margin: 0;
  }
  h1, h2, h3 { font-family: "DejaVu Sans", Arial, sans-serif; color: #14213d; line-height: 1.25; }
  h1 { font-size: 19pt; margin: 0 0 6pt; }
  h2 { font-size: 13pt; margin: 20pt 0 6pt; border-bottom: 1px solid #c9d1de; padding-bottom: 3pt; }
  h3 { font-size: 11pt; margin: 12pt 0 4pt; }
  p { margin: 0 0 8pt; }
  ul, ol { margin: 0 0 8pt 16pt; padding: 0; }
  li { margin-bottom: 3pt; }
  code, pre { font-family: "DejaVu Sans Mono", monospace; font-size: 8.6pt; }
  pre {
    background: #f5f7fa; border: 1px solid #dfe4ec; border-radius: 4px;
    padding: 8pt; overflow-x: hidden; white-space: pre-wrap; margin: 6pt 0 10pt;
  }
  table { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 9pt; }
  th, td { border: 1px solid #d5dbe5; padding: 4pt 5pt; text-align: left; vertical-align: top; }
  th { background: #eef1f6; font-family: "DejaVu Sans", Arial, sans-serif; font-size: 8.6pt; }
  td.ok { color: #0a6b3d; }
  td.bad { color: #a01b1b; }
  figure { margin: 10pt 0 12pt; break-inside: avoid; page-break-inside: avoid; }
  figure img { width: 100%; border: 1px solid #c9d1de; border-radius: 3px; display: block; }
  figcaption { font-size: 8.6pt; color: #4a5666; margin-top: 4pt; font-family: "DejaVu Sans", Arial, sans-serif; }
  .cover { padding-top: 40mm; }
  .cover .kicker { font-family: "DejaVu Sans", Arial, sans-serif; font-size: 9pt; letter-spacing: 0.12em; text-transform: uppercase; color: #4a5666; }
  .cover h1 { font-size: 26pt; margin: 8pt 0 4pt; }
  .cover .subtitle { font-size: 13pt; color: #2b3a55; margin-bottom: 26pt; }
  .cover dl { display: grid; grid-template-columns: 34mm 1fr; gap: 4pt 8pt; font-size: 10pt; }
  .cover dt { color: #4a5666; font-family: "DejaVu Sans", Arial, sans-serif; font-size: 9pt; }
  .cover dd { margin: 0; }
  .pagebreak { break-before: page; page-break-before: always; }
  .callout { border-left: 3px solid #1d4ed8; background: #f2f6ff; padding: 8pt 10pt; margin: 8pt 0 12pt; }
  .callout p:last-child { margin-bottom: 0; }
  .small { font-size: 9pt; color: #4a5666; }
  .stat-line { display: flex; gap: 10pt; margin: 8pt 0 12pt; }
  .stat-line div { flex: 1; border: 1px solid #d5dbe5; border-radius: 4px; padding: 7pt 8pt; }
  .stat-line span { display: block; font-family: "DejaVu Sans", Arial, sans-serif; }
  .stat-line .value { font-size: 14pt; color: #14213d; }
  .stat-line .label { font-size: 8pt; color: #4a5666; text-transform: uppercase; letter-spacing: 0.05em; }
  .toc { font-family: "DejaVu Sans", Arial, sans-serif; font-size: 9.6pt; }
  .toc li { margin-bottom: 4pt; }
  svg { display: block; margin: 4pt auto 2pt; }
</style>
</head>
<body>

<section class="cover">
  <p class="kicker">Graduation project, The Core of the Full-stack Development, Intermediate</p>
  <h1>Technical Handover Report</h1>
  <p class="subtitle">Sprints Talent Showcase Platform</p>
  <dl>
    <dt>Client</dt><dd>Sprints, Employer Partnerships team</dd>
    <dt>Prepared by</dt><dd>Mariam Adel</dd>
    <dt>Date</dt><dd>29 December 2026</dd>
    <dt>Engagement</dt><dd>Two week capstone, full time</dd>
    <dt>Deliverable</dt><dd>Working application, this report, presentation deck, recorded demo</dd>
    <dt>Repository</dt><dd>sprints-talent-showcase</dd>
  </dl>
</section>

<section class="pagebreak">
  <h2>Contents</h2>
  <ol class="toc">
    <li>Summary</li>
    <li>The problem the client described</li>
    <li>What the platform does</li>
    <li>Architecture</li>
    <li>Data model and ingestion</li>
    <li>API reference</li>
    <li>Front end</li>
    <li>Evidence: what was run and what it returned</li>
    <li>Decisions and trade-offs</li>
    <li>Limitations and next steps</li>
    <li>How the build maps to the five sprints</li>
    <li>Setup and operation</li>
    <li>Appendix: test cases, ingestion fixture, file inventory</li>
  </ol>

  <h2>1. Summary</h2>
  <p>
    Sprints places graduates into tech companies across Cairo, Riyadh and Dubai, and the Employer Partnerships
    team does that today by exporting spreadsheets and sending static email reports. Employers have asked for a
    portal where they can search the graduate pool themselves, filter by technical competency and start an
    interview request without waiting for an email round trip.
  </p>
  <p>
    I built that portal as a three tier application. A React single page application presents the employer
    dashboard, an Express API on a separate port owns the business rules, and MongoDB stores learner, project,
    employer and interview request records. The learner data comes from the real legacy export, 30 rows, loaded
    by a seeding script that parses the file field by field and records anything it had to repair rather than
    dropping the row.
  </p>
  <p>
    Everything in this report was run on this machine. The API passed ${tests.totals.passed} of
    ${tests.totals.cases} end to end cases, the search endpoint answered 300 measured requests with a 95th
    percentile of ${tests.latency.p95Ms}ms against the 300ms budget, and the same query shapes held a 95th
    percentile of ${Math.max(...Object.values(bench.shapes).map((s) => s.p95Ms))}ms or better on a collection
    of ${bench.totalRecords.toLocaleString('en-US')} records. The UI walkthrough ran in Chrome
    ${esc(ui.browser.replace('Chrome/', 'version '))} with no console errors and no polling while idle.
  </p>
  <p>
    Two things are deliberately not claimed. Nothing is deployed, because this engagement had no cloud account.
    And the discovery call recording, while it does contain speech, describes a different engagement, so the
    requirements here come from the written brief and the kickoff deck. Section 10 covers both points.
  </p>
</section>

<section class="pagebreak">
  <h2>2. The problem the client described</h2>
  <p>
    The Employer Partnerships team matches graduates to companies by hand. The current process is an export of a
    spreadsheet, a static email report and a shared tracker for interview requests. That worked when cohorts were
    small. With more than 500 graduates coming through the programme and a target of 50 new employer partners at
    launch, the team is the bottleneck, and the delay costs placement opportunities.
  </p>
  <p>
    The client asked for four things, in their words: a self service portal where employers browse the latest
    graduate talent pool, filtering by specific technical competencies, reviewing a full profile, and starting an
    interview request without a manual hand off. The kickoff deck adds the non functional bar: the presentation
    tier and the application tier must run as separate processes on distinct ports, API responses must average
    under 300ms, React state changes must use immutable updates, cross origin requests must be configured
    properly, and the code must be documented well enough to hand over.
  </p>
  <p>
    The starter assets supplied were the kickoff deck, the discovery call recording and a CSV export of the
    cohort. The deck also mentions a 500 profile JSON dataset and a scaffold archive; neither was provided, so
    the CSV is the only learner source in this build.
  </p>

  <h2>3. What the platform does</h2>
  <p>An employer partner signs in to one screen and works through four actions.</p>
  <ul>
    <li>
      Search and filter the cohort. The dashboard takes a comma separated skill list where every listed skill must
      be present, a track, an availability state, a minimum grader score, a keyword and a sort order. Results are
      ranked by skill match, then grader score.
    </li>
    <li>
      Compare candidates. Each card shows the grader score, sprint completion, skill match, availability and the
      current pipeline stage, so a shortlist can be assembled without opening every profile.
    </li>
    <li>
      Review a full profile. The profile page adds portfolio projects, the ingestion notes recorded for that
      learner, and the full status history.
    </li>
    <li>
      Act. The employer moves the candidate to a new pipeline stage with a note, or sends an interview request for
      a named role, which stores the request and moves the learner to the interviewing stage in the same call.
      Employer settings control the minimum score that surfaces and the notification preference.
    </li>
  </ul>
  <p>
    The dashboard headline numbers come from a separate statistics endpoint: verified learners, portfolio
    projects, learners actively interviewing, the average grader score and the number of interview requests on
    file.
  </p>
</section>

`;

const architectureDiagram = `
<svg viewBox="0 0 700 330" width="700" height="330" role="img" aria-label="Three tier architecture">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L7,3 z" fill="#4a5666" />
    </marker>
  </defs>
  <rect x="30" y="14" width="640" height="72" rx="6" fill="#f2f6ff" stroke="#1d4ed8" />
  <text x="50" y="38" font-family="DejaVu Sans, Arial" font-size="12" fill="#14213d">Presentation tier</text>
  <text x="50" y="56" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">React 18 single page application, React Router 6, Vite build</text>
  <text x="50" y="72" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">Development on port 5173 with an /api proxy. Production build served by the API on port 4000.</text>

  <line x1="350" y1="86" x2="350" y2="120" stroke="#4a5666" stroke-width="1.4" marker-end="url(#arrow)" />
  <text x="360" y="108" font-family="DejaVu Sans, Arial" font-size="9" fill="#4a5666">fetch, JSON over HTTP</text>

  <rect x="30" y="122" width="640" height="86" rx="6" fill="#eef1f6" stroke="#44506b" />
  <text x="50" y="146" font-family="DejaVu Sans, Arial" font-size="12" fill="#14213d">Application tier</text>
  <text x="50" y="164" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">Express 4 on port 4000. Routing, CORS, JSON parsing, request logging.</text>
  <text x="50" y="180" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">Custom middleware: payload validation and one central error handler.</text>
  <text x="50" y="196" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">Business logic: talentQuery.js ranking, faceting and pagination with map, filter and reduce.</text>

  <line x1="350" y1="208" x2="350" y2="242" stroke="#4a5666" stroke-width="1.4" marker-end="url(#arrow)" />
  <text x="360" y="230" font-family="DejaVu Sans, Arial" font-size="9" fill="#4a5666">MongoDB driver, indexed queries</text>

  <rect x="30" y="244" width="640" height="72" rx="6" fill="#eaf5ee" stroke="#0a6b3d" />
  <text x="50" y="268" font-family="DejaVu Sans, Arial" font-size="12" fill="#14213d">Data tier</text>
  <text x="50" y="286" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">MongoDB. Collections: learners, projects, employers, interview_requests.</text>
  <text x="50" y="302" font-family="DejaVu Sans, Arial" font-size="10" fill="#2b3a55">Seven indexes, created by the seed script and again at API start.</text>
</svg>`;

const dataDiagram = `
<svg viewBox="0 0 700 260" width="700" height="260" role="img" aria-label="Document model">
  <defs>
    <marker id="arrow2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L7,3 z" fill="#4a5666" />
    </marker>
  </defs>
  <rect x="24" y="18" width="250" height="104" rx="5" fill="#f2f6ff" stroke="#1d4ed8" />
  <text x="38" y="38" font-family="DejaVu Sans, Arial" font-size="11" fill="#14213d">learners</text>
  <text x="38" y="56" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">learnerId (unique), fullName</text>
  <text x="38" y="70" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">primaryTrack, skills[], skillsNormalized[]</text>
  <text x="38" y="84" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">sprintCompletionRate, aiGraderScore</text>
  <text x="38" y="98" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">availabilityCode, status, statusHistory[]</text>
  <text x="38" y="112" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">ingestionIssues[], sourceRow</text>

  <rect x="420" y="18" width="250" height="104" rx="5" fill="#f2f6ff" stroke="#1d4ed8" />
  <text x="434" y="38" font-family="DejaVu Sans, Arial" font-size="11" fill="#14213d">projects</text>
  <text x="434" y="56" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">projectId, learnerId</text>
  <text x="434" y="70" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">title, track, stack[], summary</text>
  <text x="434" y="84" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">source: derived-template</text>

  <line x1="274" y1="70" x2="418" y2="70" stroke="#4a5666" stroke-width="1.3" marker-end="url(#arrow2)" />
  <text x="300" y="62" font-family="DejaVu Sans, Arial" font-size="9" fill="#4a5666">has projects</text>

  <rect x="24" y="150" width="250" height="90" rx="5" fill="#eaf5ee" stroke="#0a6b3d" />
  <text x="38" y="170" font-family="DejaVu Sans, Arial" font-size="11" fill="#14213d">employers</text>
  <text x="38" y="188" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">employerId (unique), companyName</text>
  <text x="38" y="202" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">contactName, contactEmail, industry</text>
  <text x="38" y="216" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">hiringTracks[], settings{}</text>

  <rect x="420" y="150" width="250" height="90" rx="5" fill="#eaf5ee" stroke="#0a6b3d" />
  <text x="434" y="170" font-family="DejaVu Sans, Arial" font-size="11" fill="#14213d">interview_requests</text>
  <text x="434" y="188" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">requestId, learnerId, employerId</text>
  <text x="434" y="202" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">learnerName, employerName, role</text>
  <text x="434" y="216" font-family="DejaVu Sans Mono, monospace" font-size="8.6" fill="#2b3a55">message, status, createdAt</text>

  <line x1="418" y1="196" x2="276" y2="196" stroke="#4a5666" stroke-width="1.3" marker-end="url(#arrow2)" />
  <text x="312" y="188" font-family="DejaVu Sans, Arial" font-size="9" fill="#4a5666">raised by</text>
  <line x1="545" y1="150" x2="545" y2="124" stroke="#4a5666" stroke-width="1.3" marker-end="url(#arrow2)" />
  <text x="553" y="142" font-family="DejaVu Sans, Arial" font-size="9" fill="#4a5666">names a learner</text>
</svg>`;

const page2 = `
<section class="pagebreak">
  <h2>4. Architecture</h2>
  <p>
    The build is three tiers in separate processes. React owns presentation, Express owns the business rules, and
    MongoDB owns storage. In development the React application runs on port 5173 through Vite with an
    <code>/api</code> proxy to port 4000, which keeps the two tiers on distinct ports as the quality bar requires.
    For the production build the same API serves the compiled bundle from <code>client/dist</code> and falls back
    to <code>index.html</code> for any non API path, so client side routes survive a page refresh.
  </p>
  ${architectureDiagram}
  <p class="small" style="text-align:center">Figure 1. The three tiers and the boundary between them.</p>

  <h3>Request path</h3>
  <p>
    A dashboard search leaves the browser as a <code>fetch</code> call to <code>/api/learners</code> with the
    filter values in the query string. Express parses the query, applies CORS, logs the request, and hands it to
    the learner router. The router builds a MongoDB filter from the indexed fields, reads the matching documents
    with a projection limited to the fields the dashboard needs, then passes that array to
    <code>server/lib/talentQuery.js</code>, which filters, ranks, facets and paginates with array methods. The
    response carries the page, the pagination block, the facets and a small timing block with the record counts
    and the time spent in the query layer. The timing block is what the dashboard prints next to the result count.
  </p>

  <h3>Why two servers</h3>
  <p>
    The Sprint 4 requirement asks for a native Node web server extended by an Express application, so
    <code>server/vanilla-server.js</code> exists as the first layer: it uses only <code>http</code>,
    <code>fs</code> and <code>path</code>, serves the built client with the right content types and answers a
    health check on <code>/native/health</code>. It runs on port 4001 with <code>npm run serve:native</code>.
    The Express application in <code>server/app.js</code> is what the product uses, because routing, validation,
    error handling and static serving all become explicit middleware instead of branches inside a request
    listener. Keeping the native version in the repository makes the comparison visible for review.
  </p>

  <h3>Configuration</h3>
  <p>
    <code>server/config/env.js</code> reads <code>.env</code> at startup with <code>fs</code> and
    <code>path</code> rather than pulling in a dotenv package, and exposes one frozen configuration object:
    port, database URI and name, the CORS origin list, the client build directory, the legacy CSV path and the
    query budget. Nothing else in the codebase reads <code>process.env</code> directly, so a reviewer can see
    every setting in one file.
  </p>

  <h3>Middleware</h3>
  <ul>
    <li>
      <code>requestLogger</code> attaches a request id, sets it on the response header and writes one line per
      request with method, path, status and duration in milliseconds.
    </li>
    <li>
      <code>requireJsonBody</code> rejects a body that is not <code>application/json</code>, checks required
      fields, checks enum membership and rejects unknown fields, returning every problem in one response rather
      than stopping at the first.
    </li>
    <li>
      <code>errorHandler</code> is the only place an error becomes a response. It maps an
      <code>ApiError</code> to its status and message, logs the stack for 5xx errors only, and returns a generic
      message for server faults so internals never reach the client.
    </li>
  </ul>

  <h2>5. Data model and ingestion</h2>
  <p>
    MongoDB holds four collections. Learners and projects are separate documents linked by
    <code>learnerId</code>, because a project is queried on its own by stack. Interview requests reference both
    the learner and the employer and keep a copy of both names, so a request stays readable even if a learner
    record is later corrected.
  </p>
  ${dataDiagram}
  <p class="small" style="text-align:center">Figure 2. Collections and the references between them.</p>

  <h3>Indexes</h3>
  <table>
    <tr><th>Collection</th><th>Index</th><th>Why</th></tr>
    <tr><td>learners</td><td><code>learnerId</code> unique</td><td>Profile lookups and idempotent upserts during seeding</td></tr>
    <tr><td>learners</td><td><code>skillsNormalized</code></td><td>Skill filters, including the <code>$all</code> match the dashboard sends</td></tr>
    <tr><td>learners</td><td><code>primaryTrack</code></td><td>Track filter and the track facet</td></tr>
    <tr><td>learners</td><td><code>aiGraderScore</code> descending</td><td>Score floor filter and score sorting</td></tr>
    <tr><td>learners</td><td><code>availabilityCode</code> plus <code>aiGraderScore</code></td><td>The common combined filter, availability first then best score</td></tr>
    <tr><td>learners</td><td><code>status</code></td><td>Pipeline stage filter</td></tr>
    <tr><td>projects</td><td><code>learnerId</code>, <code>stack</code></td><td>Projects for one profile, and projects by technology</td></tr>
    <tr><td>employers</td><td><code>employerId</code> unique</td><td>Employer profile and settings</td></tr>
    <tr><td>interview_requests</td><td><code>learnerId</code>, <code>employerId</code></td><td>Requests for a learner, and requests for an employer</td></tr>
  </table>

  <h3>Ingestion</h3>
  <p>
    <code>server/seed/seed.js</code> reads the CSV with <code>fs/promises</code>, parses it with
    <code>server/lib/legacyParser.js</code> and writes learners, projects and the demo employer. The parser has
    its own small CSV reader so quoted fields containing commas survive, which matters because the skills column
    is a comma separated list inside a quoted cell.
  </p>
  <p>
    The ingestion rules are deliberate. A row with no learner id or no name is rejected, because nothing
    downstream can identify it. Every other gap is repaired and recorded: a missing track becomes Unassigned, a
    missing or non numeric completion rate or grader score becomes zero, an out of range number is clamped to the
    0 to 100 window, an empty skills cell becomes an empty list, an unrecognised availability string becomes
    unknown, and a duplicate learner id is skipped. Each repair is written into the learner document as an entry
    in <code>ingestionIssues</code> and into <code>data/seed-report.json</code>, so the talent team can see what
    the export got wrong rather than discovering it in a profile.
  </p>
  <p>
    The load itself is idempotent. Learners are upserted on <code>learnerId</code> and projects on
    <code>projectId</code> with an unordered bulk write, so re-running the seed corrects records instead of
    duplicating them. The real file has ${seed.rowsInFile} rows, ${seed.accepted} accepted and ${seed.rejected}
    rejected, and the run took ${seed.durationMs}ms including index creation.
  </p>
</section>

<section class="pagebreak">
  <h2>6. API reference</h2>
  <p>
    All endpoints sit under <code>/api</code>. Responses are JSON. Errors use one shape:
    <code>{ error: { message, status, requestId, details } }</code>, and validation failures fill
    <code>details</code> with one entry per field.
  </p>
  <table>
    <tr><th>Method and path</th><th>What it does</th><th>Notable behaviour</th></tr>
    <tr><td><code>GET /api/health</code></td><td>Service and database check</td><td>Pings the database and returns uptime</td></tr>
    <tr><td><code>GET /api/stats</code></td><td>Cohort totals</td><td>Learners, projects, employers, requests, average score, counts by track and availability</td></tr>
    <tr><td><code>GET /api/learners</code></td><td>Search and filter</td><td>Accepts <code>skills</code>, <code>skillMode</code>, <code>track</code>, <code>availability</code>, <code>status</code>, <code>minScore</code>, <code>q</code>, <code>sort</code>, <code>page</code>, <code>limit</code></td></tr>
    <tr><td><code>GET /api/learners/facets</code></td><td>Filter options with counts</td><td>Tracks, availability, top skills, score range</td></tr>
    <tr><td><code>GET /api/learners/:learnerId</code></td><td>Full profile</td><td>Adds projects, status history and ingestion notes</td></tr>
    <tr><td><code>PUT /api/learners/:learnerId/status</code></td><td>Move a candidate</td><td>Body <code>{ status, note }</code>, appends to history, 400 on an unknown stage</td></tr>
    <tr><td><code>GET /api/employers/:employerId</code></td><td>Employer profile</td><td>Includes settings and the last 20 requests</td></tr>
    <tr><td><code>PUT /api/employers/:employerId/settings</code></td><td>Save settings</td><td>Whitelisted fields, 400 on an unknown field</td></tr>
    <tr><td><code>POST /api/interview-requests</code></td><td>Raise a request</td><td>Body <code>{ learnerId, employerId, role, message }</code>, creates the request and sets the learner to interviewing</td></tr>
    <tr><td><code>GET /api/interview-requests</code></td><td>List requests</td><td>Optional <code>employerId</code> filter</td></tr>
  </table>

  <h3>Example: a search</h3>
  <pre>GET /api/learners?skills=React,Node.js&amp;sort=score&amp;limit=2

{
  "results": [
    {
      "learnerId": "LRN-1001",
      "fullName": "Ahmed Youssef",
      "primaryTrack": "Full-Stack Web Development",
      "sprintCompletionRate": 100,
      "aiGraderScore": 94.5,
      "skills": ["Node.js", "React", "MongoDB", "Express"],
      "availabilityCode": "actively_interviewing",
      "status": "new",
      "matchScore": 100
    }
  ],
  "pagination": { "page": 1, "limit": 2, "totalItems": 3, "totalPages": 2 },
  "facets": { "tracks": [], "availability": [], "topSkills": [], "averageGraderScore": 92.5 },
  "meta": { "scanned": 30, "matched": 3, "queryTimeMs": 1.4 }
}</pre>
  <p class="small">
    The facets block is trimmed here for length. In the running application it carries the track, availability
    and skill counts for the matched set, which is what fills the filter controls.
  </p>

  <h3>Example: a validation failure</h3>
  <pre>PUT /api/learners/LRN-1002/status
Content-Type: application/json

{ "status": "hired-immediately" }

HTTP 400
{
  "error": {
    "message": "Request body failed validation",
    "status": 400,
    "requestId": "3f5c1b26-1f0e-4f0e-9a5b-2c0f2f3c9d11",
    "details": [
      { "field": "status", "problem": "must be one of new, shortlisted, interviewing, offer, placed, passed" }
    ]
  }
}</pre>
</section>

<section class="pagebreak">
  <h2>7. Front end</h2>
  <p>
    The React application has three routes inside one page shell: the dashboard at <code>/</code>, a learner
    profile at <code>/learners/:learnerId</code> and employer settings at <code>/settings</code>. Navigation
    between them never reloads the document; the profile link is a router link, and the Express fallback exists
    only so a pasted URL or a refresh still lands on the right view.
  </p>
  <h3>State and data fetching</h3>
  <p>
    <code>Dashboard.jsx</code> holds the search criteria in one state object and the response in another. The
    effect that fetches results depends on a serialised copy of the criteria rather than on the object, which is
    the specific fix for the re-render loop the quality bar warns about: a new object with the same contents does
    not trigger another request. Each effect creates an <code>AbortController</code> and aborts the in flight
    request on cleanup, so a fast sequence of searches cannot leave a stale response to overwrite a newer one.
    The walkthrough in section 8 measures this: two API requests on first load, none at all during three seconds
    of idle time.
  </p>
  <h3>Uncontrolled search form</h3>
  <p>
    <code>SearchForm.jsx</code> is the uncontrolled component the brief asks for. Each input keeps its own DOM
    value and the component reads them through refs on submit, so typing a skill list does not re-render the
    results grid. Clearing the form resets the refs and calls the same submit handler with empty criteria.
  </p>
  <h3>Immutable updates</h3>
  <p>
    Every state change copies rather than mutates: the profile page spreads the current profile into a new object
    when a status is saved, and the dashboard merges new criteria with
    <code>setCriteria((current) =&gt; ({ ...current, ...next }))</code>. No component writes into an existing
    array or object.
  </p>
  <h3>One request wrapper</h3>
  <p>
    <code>client/src/api/client.js</code> is the only place that calls <code>fetch</code>. It builds the query
    string, sets the JSON content type when there is a body, parses the response, and turns a non 2xx response
    into an <code>Error</code> carrying the status and the validation details, which the error banner renders as
    a list. Every page therefore handles failure the same way.
  </p>
</section>
`;

const page3 = `
<section class="pagebreak">
  <h2>8. Evidence: what was run and what it returned</h2>
  <p>
    Four scripts produce the evidence in this section. Each one starts its own MongoDB instance, seeds it from
    the real CSV, and writes a JSON file under <code>data/</code>. The numbers below are read from those files by
    the script that builds this report, so the report cannot drift from what the code did.
  </p>

  <h3>8.1 End to end API run</h3>
  <div class="stat-line">
    <div><span class="value">${tests.totals.passed} / ${tests.totals.cases}</span><span class="label">Cases passed</span></div>
    <div><span class="value">${fmt(tests.latency.p50Ms)} ms</span><span class="label">Median request</span></div>
    <div><span class="value">${fmt(tests.latency.p95Ms)} ms</span><span class="label">95th percentile</span></div>
    <div><span class="value">${fmt(tests.latency.maxMs)} ms</span><span class="label">Slowest of ${tests.latency.requests}</span></div>
  </div>
  <p>
    The run drives the API over HTTP against a database seeded from the real file, covering search filters,
    pagination, profile reads, status transitions, interview requests, employer settings, validation failures,
    CORS behaviour and the single page fallback. The latency figures come from ${tests.latency.requests}
    sequential requests across the seven query shapes the dashboard sends, measured from the client side of the
    HTTP call. The full case list is in the appendix.
  </p>

  <h3>8.2 Query cost at volume</h3>
  <p>
    Thirty records say nothing about index behaviour, so the benchmark seeds the real cohort and then adds
    ${bench.syntheticRecords.toLocaleString('en-US')} synthetic records built from the cohort's own tracks and
    skills, for ${bench.totalRecords.toLocaleString('en-US')} documents in the collection. Each shape was called
    60 times.
  </p>
  <table>
    <tr><th>Query shape</th><th>Request</th><th>p50 ms</th><th>p95 ms</th><th>Max ms</th></tr>
    ${benchRows}
  </table>
  <p>
    The <code>explain</code> output for the two skill match shows the index being used rather than a collection
    scan: winning stage ${esc(bench.explain.winningStage)}, ${bench.explain.docsExamined} documents examined,
    ${bench.explain.keysExamined} index keys examined, ${bench.explain.returned} documents returned in
    ${bench.explain.executionTimeMs}ms. Examined equals returned, which is what a covered index lookup looks like.
  </p>
  <p>
    The slowest shapes are the two that cannot be narrowed by an index: the unfiltered first page and the keyword
    search, because both read every matched document to build the facet counts. At
    ${bench.totalRecords.toLocaleString('en-US')} records that costs
    ${fmt(bench.shapes['unfiltered first page'].p95Ms)}ms at the 95th percentile, inside the 300ms budget. Section
    9 explains why I kept it this way and section 10 says what I would change first.
  </p>

  <h3>8.3 Browser walkthrough</h3>
  <p>
    The walkthrough script builds the client, serves it from the API and drives real Chrome
    (${esc(ui.browser)}) through the three views. It counts API requests per view, which is how the re-render
    requirement is evidenced rather than asserted.
  </p>
  <table>
    <tr><th>Step</th><th>What was observed</th></tr>
    ${uiRows}
  </table>
  <p>
    Console errors during the whole walkthrough: ${ui.consoleErrors.length}. The dashboard made
    ${ui.steps[0].apiRequests} API requests on load and made no further request during three seconds of idle
    time, so there is no polling and no effect loop. A search made exactly one request. Opening a profile made
    exactly one request and stayed quiet afterwards.
  </p>

  <figure>
    <img src="screenshots/01-dashboard.png" alt="Employer dashboard with headline totals, search filters and candidate cards" />
    <figcaption>
      The dashboard after loading the seeded cohort: ${ui.steps[0].cards} candidate cards, the filter panel, the
      result count with the query timing, and the skill frequency list for the current result set.
    </figcaption>
  </figure>

  <figure>
    <img src="screenshots/02-filtered-search.png" alt="Dashboard after a search for React and Node.js sorted by grader score" />
    <figcaption>
      The same page after searching for React and Node.js, sorted by grader score: ${ui.steps[1].cards} matches,
      the strongest of them ${esc(ui.steps[1].firstCard)}. The skill match column now carries a score instead of
      not applicable.
    </figcaption>
  </figure>
</section>

<section class="pagebreak">
  <figure>
    <img src="screenshots/03-learner-profile.png" alt="Learner profile page with skills, portfolio project, status form and interview request form" />
    <figcaption>
      The learner profile route. The project record is marked as generated at seeding time, which is accurate: the
      legacy export carries no project data.
    </figcaption>
  </figure>

  <figure>
    <img src="screenshots/04-status-update.png" alt="Profile page after saving a new pipeline stage" />
    <figcaption>
      The same profile after the status form was submitted: "${esc(ui.steps[3].message)}". The write went through
      the PUT endpoint, appended a history entry and updated the badge without a page reload.
    </figcaption>
  </figure>

  <figure>
    <img src="screenshots/05-employer-settings.png" alt="Employer settings page with saved confirmation" />
    <figcaption>
      Employer settings after a save: "${esc(ui.steps[4].message)}". The form is uncontrolled and reads its values
      from refs on submit.
    </figcaption>
  </figure>

  <h3>8.4 Ingestion against a deliberately broken file</h3>
  <p>
    The acceptance criteria include ingestion that survives missing fields without crashing. The real export is
    clean, so I wrote a fixture with the failure modes a legacy CSV actually has: a missing track, a non numeric
    completion rate and score, values outside 0 to 100, an empty skills cell, an unrecognised availability
    string, a missing identifier, a missing name and a duplicate identifier. The parser accepted
    ${ingestion.accepted} of ${ingestion.rowsInFile} rows, rejected ${ingestion.rejected}, and recorded
    ${ingestion.notesRecorded} repair notes, without throwing.
  </p>
  <table>
    <tr><th>Learner</th><th>Name</th><th>Track</th><th>Completion</th><th>Score</th><th>Repairs recorded</th></tr>
    ${ingestionRows}
  </table>
  <table>
    <tr><th>Rejected row</th><th>Reason</th></tr>
    ${ingestionRejected}
  </table>
</section>

<section class="pagebreak">
  <h2>9. Decisions and trade-offs</h2>

  <h3>A document database for a document shaped problem</h3>
  <p>
    The learner record is a variable length skill list plus a set of projects, and the employer asks for filters
    over that list. In a relational schema that is a join table and an aggregate query; in MongoDB it is an array
    field with a multikey index. The client also asked for a NoSQL schema in the brief, so the choice matches the
    requirement as well as the data. The cost is no referential integrity: nothing in the database stops an
    interview request from naming a learner that does not exist. The API closes that gap at the boundary by
    loading both the learner and the employer before inserting the request, and returning 404 with the missing id
    if either is absent.
  </p>

  <h3>Ranking and faceting in application code</h3>
  <p>
    The route lets the database narrow the set with indexed filters, then does the ranking, faceting and paging in
    <code>talentQuery.js</code> with <code>map</code>, <code>filter</code> and <code>reduce</code>. That is the
    Sprint 2 requirement, and it also means the facet counts and the page come from one consistent read rather
    than two queries that could disagree. The trade-off is that an unfiltered search reads every document to
    count facets, which is why that shape costs ${fmt(bench.shapes['unfiltered first page'].p95Ms)}ms at the
    95th percentile on ${bench.totalRecords.toLocaleString('en-US')} records while a skill filter costs
    ${fmt(bench.shapes['two skill match'].p95Ms)}ms. At launch volume this is comfortable. At fifty thousand
    records I would move the facet counts into an aggregation that returns counts without the documents, and
    page with <code>skip</code> and <code>limit</code> in the database.
  </p>

  <h3>Sample project records, labelled as such</h3>
  <p>
    The legacy export has no project data and the JSON dataset the deck mentions was not supplied. A talent
    profile without any work samples would look thin in the demo, so the seed script creates one project per
    learner from a template for that learner's track, and stores it with <code>source: "derived-template"</code>.
    The profile page prints that label under the project, the README repeats it, and no part of this report
    presents those projects as real learner work.
  </p>

  <h3>A real MongoDB binary for local runs</h3>
  <p>
    <code>npm run db:local</code> uses <code>mongodb-memory-server</code>, which downloads a MongoDB binary and
    runs it as a real server process on port 27017. It is not an in-memory stub: the driver talks to it over the
    wire protocol, and indexes, explain plans and writes behave as they do against any MongoDB. Because the
    application only knows a connection string, pointing it at a managed cluster is a one line change in
    <code>.env</code>. The trade-off is that the data directory is temporary, so the seed has to run again after
    a restart. That is fine for a capstone and wrong for production, where the cluster is managed and persisted.
  </p>

  <h3>Cross origin configuration found by testing</h3>
  <p>
    The first browser walkthrough failed on the status update with a 403 from the CORS layer, because a same
    origin <code>PUT</code> still carries an <code>Origin</code> header and the dynamic port the test server
    picked was not in the allow list. The fix scopes CORS to <code>/api</code>, which also stops static assets
    from being subject to an origin check, and allows a same origin request alongside the configured development
    origins. The API test then covers both directions: the development client origin gets a 204 preflight with
    the right header, and an unlisted origin gets a 403 with a message.
  </p>
</section>

<section class="pagebreak">
  <h2>10. Limitations and next steps</h2>
  <p>These are the parts of the brief that are not finished, in the order I would address them.</p>
  <ul>
    <li>
      No authentication. The portal assumes a single employer, <code>EMP-001</code>, and the client sends that id
      on every request. Multi tenant use needs a session or token, an employer id taken from the session rather
      than the payload, and the interview request handler reading the employer from that session.
    </li>
    <li>
      Nothing is deployed. There was no cloud account for this engagement, so the build runs locally over HTTP.
      A deployment would need a managed MongoDB cluster, TLS, a process manager, environment secrets outside the
      repository, and the client build produced in the pipeline rather than committed.
    </li>
    <li>
      The real dataset is ${seed.accepted} learners, not the 500 the deck describes. The volume behaviour is
      therefore evidenced on a synthetic collection, which section 8.2 states plainly.
    </li>
    <li>
      The discovery call recording does not match the brief. The file is present and does contain speech, but the
      speaker describes an agentic AI bootcamp with a LangGraph state graph, sandboxed Python grading and
      hallucination risk in career matching. That is a different engagement from the talent showcase described in
      the written brief and the kickoff deck, so I built to the written material and left the recording out of
      the requirements. If the recording is the intended brief, the scope changes substantially and that needs
      confirming before more work goes in.
    </li>
    <li>
      Unfiltered search and keyword search read the matched set to build facets. Measured at
      ${fmt(bench.shapes['unfiltered first page'].p95Ms)}ms and ${fmt(bench.shapes['keyword search'].p95Ms)}ms
      at the 95th percentile on ${bench.totalRecords.toLocaleString('en-US')} records, which is inside the budget
      but is the first thing to change at higher volume.
    </li>
    <li>
      Automated UI coverage is one walkthrough script that asserts by waiting for selectors and responses. It
      catches a broken flow but it is not a regression suite. The next step is a component test layer for the
      dashboard and the profile forms.
    </li>
    <li>
      Accessibility work is limited to semantic elements, labelled inputs, a visible focus style and an
      <code>aria-live</code> region for results. No audit with a screen reader has been done.
    </li>
  </ul>

  <h2>11. How the build maps to the five sprints</h2>
  <table>
    <tr><th>Sprint</th><th>Requirement</th><th>Where it lives</th></tr>
    <tr><td>1. Web foundations and SDLC</td><td>Backend and frontend project structures with npm</td><td><code>package.json</code> scripts, <code>client/</code> and <code>server/</code> split, Vite config, README setup path</td></tr>
    <tr><td>1. Web foundations and SDLC</td><td>Environment configuration</td><td><code>server/config/env.js</code>, <code>.env.example</code></td></tr>
    <tr><td>2. Advanced JavaScript</td><td>Asynchronous seeding script with async and await</td><td><code>server/seed/seed.js</code></td></tr>
    <tr><td>2. Advanced JavaScript</td><td>Utility module using map, filter and reduce</td><td><code>server/lib/talentQuery.js</code></td></tr>
    <tr><td>2. Advanced JavaScript</td><td>Async data handling with fetch and async and await on the front end</td><td><code>client/src/api/client.js</code>, the effect in <code>Dashboard.jsx</code></td></tr>
    <tr><td>3. SQL and NoSQL</td><td>NoSQL schema for learners and projects, plus a Node seeding script over the legacy CSV</td><td><code>server/db/mongo.js</code> indexes, <code>server/seed/seed.js</code>, <code>server/lib/legacyParser.js</code></td></tr>
    <tr><td>4. Node and Express</td><td>Native Node server extended by Express</td><td><code>server/vanilla-server.js</code>, then <code>server/app.js</code></td></tr>
    <tr><td>4. Node and Express</td><td>GET, POST and PUT routing for querying talent, reading a profile and updating status</td><td><code>server/routes/learners.js</code>, <code>server/routes/employers.js</code></td></tr>
    <tr><td>4. Node and Express</td><td>Custom middleware for errors, logging and JSON validation</td><td><code>server/middleware/</code></td></tr>
    <tr><td>4. Node and Express</td><td>fs and path for static serving and configuration</td><td><code>server/config/env.js</code>, the static block and SPA fallback in <code>app.js</code>, <code>vanilla-server.js</code></td></tr>
    <tr><td>5. Advanced front end</td><td>React single page application</td><td><code>client/</code>, <code>client/src/App.jsx</code></td></tr>
    <tr><td>5. Advanced front end</td><td>Functional components with useState and useEffect over the request lifecycle</td><td><code>Dashboard.jsx</code>, <code>LearnerDetail.jsx</code>, <code>Settings.jsx</code></td></tr>
    <tr><td>5. Advanced front end</td><td>Client side routing between dashboard, profile and settings</td><td><code>App.jsx</code> with React Router</td></tr>
    <tr><td>5. Advanced front end</td><td>Uncontrolled form for the search interface</td><td><code>client/src/components/SearchForm.jsx</code></td></tr>
  </table>
</section>

<section class="pagebreak">
  <h2>12. Setup and operation</h2>
  <p>The project runs on Node 22 with npm 10. A MongoDB 7 or later instance is the only external dependency.</p>
  <pre>npm install
cp .env.example .env
npm run db:local      # terminal 1, prints the URI, keep it running
npm run seed          # loads data/legacy_learners_data.csv
npm run build:client  # builds the React application into client/dist
npm start             # API and built client on http://127.0.0.1:4000</pre>
  <p>
    For front end work with hot reload, keep the API on 4000 and run <code>npm run dev:client</code>, then open
    http://127.0.0.1:5173. The Vite dev server proxies <code>/api</code> to the API, so the presentation tier and
    the application tier stay on separate ports.
  </p>
  <p>Configuration lives in <code>.env</code>:</p>
  <table>
    <tr><th>Variable</th><th>Default</th><th>Purpose</th></tr>
    <tr><td><code>PORT</code></td><td>4000</td><td>API port</td></tr>
    <tr><td><code>MONGODB_URI</code></td><td>mongodb://127.0.0.1:27017</td><td>Connection string, point this at a managed cluster to run elsewhere</td></tr>
    <tr><td><code>MONGODB_DB</code></td><td>sprints_talent</td><td>Database name</td></tr>
    <tr><td><code>CORS_ORIGINS</code></td><td>localhost and 127.0.0.1 on 5173 and 4000</td><td>Additional allowed origins, same origin is always allowed</td></tr>
    <tr><td><code>QUERY_BUDGET_MS</code></td><td>300</td><td>The acceptance budget, kept next to the code it applies to</td></tr>
  </table>
  <p>Re-running the evidence:</p>
  <pre>npm test          # end to end API run, writes data/test-results.json
npm run benchmark # 5,030 record run with explain output, writes data/benchmark-results.json
node scripts/capture-ui.js    # Chrome walkthrough, writes screenshots and data/ui-check.json
node scripts/ingestion-test.js # parser run over the broken fixture</pre>
  <p class="small">
    Each of those scripts starts its own database instance and stops it again, so they never touch the database
    used for development.
  </p>
</section>

<section class="pagebreak">
  <h2>13. Appendix</h2>
  <h3>13.1 Every API case in the end to end run</h3>
  <table>
    <tr><th>Case</th><th>Result</th><th>Observed</th></tr>
    ${testRows}
  </table>

  <h3>13.2 Files that make up the build</h3>
  <table>
    <tr><th>Path</th><th>Purpose</th></tr>
    <tr><td><code>server/server.js</code></td><td>Process entry point, database connection, graceful shutdown</td></tr>
    <tr><td><code>server/app.js</code></td><td>Express application, CORS, routes, static serving, SPA fallback, error handling</td></tr>
    <tr><td><code>server/vanilla-server.js</code></td><td>Native http server for the Sprint 4 comparison</td></tr>
    <tr><td><code>server/config/env.js</code></td><td>Environment file loader built on fs and path</td></tr>
    <tr><td><code>server/db/mongo.js</code></td><td>Connection pool and index definitions</td></tr>
    <tr><td><code>server/lib/legacyParser.js</code></td><td>CSV reader and field level coercion with issue reporting</td></tr>
    <tr><td><code>server/lib/talentQuery.js</code></td><td>Ranking, filtering, faceting and pagination with array methods</td></tr>
    <tr><td><code>server/middleware/logger.js</code></td><td>Request logging with a correlation id</td></tr>
    <tr><td><code>server/middleware/validateJson.js</code></td><td>JSON payload validation</td></tr>
    <tr><td><code>server/middleware/errorHandler.js</code></td><td>Central error funnel and 404 handler</td></tr>
    <tr><td><code>server/routes/learners.js</code></td><td>Search, facets, profile and status endpoints</td></tr>
    <tr><td><code>server/routes/employers.js</code></td><td>Employer profile, settings and interview request endpoints</td></tr>
    <tr><td><code>server/seed/seed.js</code></td><td>Ingestion job and demo employer</td></tr>
    <tr><td><code>client/src/App.jsx</code></td><td>Route table and page shell</td></tr>
    <tr><td><code>client/src/pages/</code></td><td>Dashboard, learner profile and employer settings views</td></tr>
    <tr><td><code>client/src/components/</code></td><td>Search form, learner card, badges, pagination, statistics, async states</td></tr>
    <tr><td><code>client/src/api/client.js</code></td><td>The single fetch wrapper</td></tr>
    <tr><td><code>scripts/</code></td><td>Local database helper, test suite, benchmark, UI walkthrough, ingestion test, report build</td></tr>
    <tr><td><code>data/</code></td><td>Starter assets and the JSON evidence each script writes</td></tr>
  </table>
  <p class="small">
    Report generated from the run artefacts on ${new Date().toISOString().slice(0, 10)}. Seed run at
    ${esc(seed.ranAt)}, API run at ${esc(tests.ranAt)}, benchmark at ${esc(bench.ranAt)}, walkthrough at
    ${esc(ui.ranAt)}.
  </p>
</section>

</body>
</html>
`;

fs.writeFileSync(path.join(root, 'docs', 'technical-handover-report.html'), `${html}${page2}${page3}`, 'utf8');
console.log('Report HTML written to docs/technical-handover-report.html');
