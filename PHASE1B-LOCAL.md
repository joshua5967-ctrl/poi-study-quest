# Phase 1B local build and review

**Partial · 14 December 2026 MYT · Prepared for Joshua and Gemini, not sent externally**

This is a local implementation checkpoint on `ai-tuition-2027` at `e664ef032644636b631c6e4f9b6030aa12ac4768`, in `C:\Users\joshu\poi-ai-tuition`. Git directory and common directory are both `.git`. Codex was the sole implementation writer. No changes staged, committed, pushed or deployed. The pre-existing modified .gitignore and untracked lessons are preserved. The original 12 curriculum file hashes and both schema hashes matched the initial inspection.

The candidate SHA-256 is `0bea2282d3ec9ccf741023a8f1ea23d3fab8315bb3861f1d06b8372bbaf2a7a6`. Hash the UTF-8 slash-normalized relative path followed by raw file bytes for each file in backend, curriculum, student-app, tests, validation in that order, sorting recursive relative paths within each folder using Node's default string sort on Windows. Exclude node_modules, .wrangler and dist. This note is outside that set.

## Evidence

Node v26.13.1 and npm 11.20.0 on Windows. Run the first three commands at the repository root. Each reported count describes the last run of that check.

| Command | Result |
| --- | --- |
| `node validation/validate-curriculum.mjs` | Exit 1. All six originals fail the required default rescue mapping, starting at q1_diag. |
| `node validation/validate-curriculum.mjs --demo` | Exit 0. Six pairs, 24 base questions and 48 variants, using the local overlay. |
| `node --test tests/worker.test.mjs` | Exit 0. 13 passed, 0 failed, skipped or cancelled. Final run 22:19:27–28 MYT. Earlier 9- and 11-test runs overlap. |
| `npm.cmd run build` in student-app | Exit 1. Missing tsc. Vite did not run. |
| `npm.cmd run typecheck` in backend | Exit 1. Missing tsc. |

The npm commands used a workspace cache under backend/.wrangler. The default npm cache inventory returned EPERM. No dependency installation was attempted. Build checks predate final source changes and need a fresh run after approved installation. Raw command output is in the session.

The tests invoke the Worker with Web Requests, a Node SQLite adapter executing the original schema plus database/auth.sql, synthetic password hashes, and mocked Sheets requests. Coverage includes all 72 prompt projections, duplicate keys and rejected nested fields, Chinese text in both scripts, retries and prerequisites, guarded concurrent submission, expiry and replay, cross-account access, receipt matching, review success and failure, mock export authorization, rollback and fixed-range retries.

**Not run** — Wrangler, native D1, browser rendering, touch tracing, real IndexedDB failure and recovery, bundle inspection, external Sheets and deployment. No live credentials or student data were used. The hourly export needs a valid externally managed Sheets access token and separate sheet IDs. Token renewal is outside this local implementation.

## Curriculum handoff

The offline validator implements the Draft 7 keywords used by the two supplied schemas. It checks both documents and the additional contract rules. The demo path first checks the supplied schemas and then applies `validation/demo.mjs` in memory before pair validation. It adds a default card and two empty default mappings per question, edits revealing cues, and replaces a learner name in one public example. No private answer keys are added to the application. The Worker shuffles choice order per instance. The structural checks cannot establish that hints are pedagogically fair.

Gemini should review the proposed cue changes, all retry difficulty and mappings, the Chinese pairs, and the textbook and edition references. The original English and Chinese Standard 4 edition strings reference 2017. Confirm the intended 2027 materials before publication. Apply approved edits to unpublished drafts or create a new version for published material. Retire the overlay when the authoring fixes are adopted. Require a clean strict run before publication.

## Local preview after installation approval

Use Node 26 and a fresh local D1 store. Only after approval, run `npm.cmd install --ignore-scripts --no-audit --no-fund` separately in backend and student-app. Verify the two npm checks above. Review generated locks and the student bundle. No package lock existed at this checkpoint.

In backend, set two different disposable local passwords in the process environment as JOHN_DEMO_PASSWORD and JOSEPH_DEMO_PASSWORD without putting them in files or shell history. Then use these commands for a fresh local preview.

```powershell
npm.cmd run seed
npm.cmd run init:local
npm.cmd run dev
```

The generator writes private SQL and a random attempt secret exclusively under ignored .wrangler. Keep this secret stable for replay. The generator refuses to overwrite files. Do not repeat initialization against an existing store. The placeholder D1 ID and loopback origin are for local use only. The dev command uses Wrangler's [environment file flag](https://developers.cloudflare.com/workers/wrangler/commands/workers/).

In a second terminal in student-app, use the following commands.

```powershell
$env:VITE_DEMO='true'
npm.cmd run dev
```

Open `http://localhost:5173`. The demo flag labels the login screen. Both modes use the same-origin API. Sign in as john or joseph using the chosen local password. Confirm the secure cookie works in the target browser. Only the authored Chinese lesson uses [Hanzi Writer with locally bundled stroke data](https://hanziwriter.org/docs.html). Joseph has no assigned Chinese unit. His Malay card uses the same reusable widget without tracing.

Implementation choices for review include alphabetical lesson order after due work, one level per 100 XP, illustrative mastery bar widths, sessions of 72 and 85 minutes by year level and a five-minute break at the end. Trend points are the latest server summary observed per day on this device, up to 14 days. Signing in again resumes queued work. The app needs connectivity to start a fresh session.

## Review boundary

High priority independent security and grading review is required before real student use. Check student isolation on a shared device, cookie handling, private-content boundaries, retry and scheduling transitions, transactional races on D1, recovery after a dropped response, and fixed-range exports. Review the compiled app on a tablet with reduced motion, offline mode and storage denial. The local tests do not establish runtime readiness. No reviewer was dispatched. Gemini retains review and later Git actions under Joshua's instructions. No deployment authorized.
