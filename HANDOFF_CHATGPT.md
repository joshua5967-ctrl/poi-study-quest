# Poi AI Tuition 2027 — Handoff Checkpoint for ChatGPT (Cloud Continuation)

**Checkpoint Date:** 2026-12-19 (MYT)  
**GitHub Repo:** `joshua5967-ctrl/poi-study-quest`  
**Active Branch:** `ai-tuition-2027` (**NEVER touch `main`**)  
**Code Commit:** `c47eef7` (preceded by `ba00b2b` and `56137a4`)

## 1. Launch Context & Locked Owner Policy Decisions
- **Launch Target:** Monday, **21 December 2026**
  - Holiday Beginner Bridge: **10:00 AM–12:00 PM MYT** (switches to **7:00 PM–9:00 PM MYT** on Tenby Term 1 2027 start)
  - Week 1 No-Loss Soft Launch: `2026-12-21` to `2026-12-27` MYT (`0 XP` deducted on wrong answers; normal deductions resume Mon `2026-12-28`)
  - Students (Sekolah Sri Tenby Setia Eco Gardens): **John** (Standard 4, KSSR Semakan 2017) and **Joseph** (Tingkatan 1, KP2027)
- **Approved Policy Decisions:**
  1. **Fraud Signals:** Log and warn only (`0 XP` auto-deduction, no automatic streak reset). Any `-150 XP` deduction requires manual parent approval in the Parent Tracker.
  2. **Parent Demo (`/demo/`):** Locked behind Parent Passcode (`851227`) so students cannot preview upcoming quiz or retention questions.
  3. **Staging DB Hygiene:** Keep remote D1 (`poi-pilot-staging`) at **0 XP** for Monday's launch.

## 2. Verified Current State (as of `c47eef7`)
- **Build & Tests (Verified on `c47eef7`):**
  - Backend TypeScript (`./backend/node_modules/.bin/tsc --noEmit -p backend/tsconfig.json`): **PASS**
  - Frontend Build (`cd student-app && npm run build`): **PASS** (`dist/assets/main-Cp4joDd4.js`)
  - Automated Test Suite (`node --test tests/worker.test.mjs`): **35/35 PASS**
- **Codex CLI Audit Progression (`gpt-6.3-astra`, medium, read-only):**
  - Round 1 (`b194818`): **61/100** — CHANGES REQUIRED
  - Round 2 (`56137a4` + tree): **81/100** — CHANGES REQUIRED
  - Round 3 (`ba00b2b`): **92/100** — CHANGES REQUIRED (`P0-A` Assessment Enforcement **FIXED**, `P0-C` Atomic Teach-Back XP **FIXED**)
  - Round 4 (`c47eef7`): **96/100** — CHANGES REQUIRED (**only 2 surgical blockers remain**)

## 3. Exact Remaining Blockers to Reach `ACCEPTED` (Fix These 2 Items Only)

### Blocker 1 — P0-B: Unfiltered Retry Hints When Gemini Is Off or `cycle > 0`
- **Evidence:** `backend/src/grading.ts:197–200` only calls `coachWrongAnswer()` when `cycle === 0 && !isReflection && env.GEMINI_API_KEY`. When `GEMINI_API_KEY` is unset OR on subsequent retries (`cycle > 0`), it returns raw `card.hint` unfiltered.
- **Confirmed Leak:** `curriculum/private-assessments/j_eng_01.json:141–154` explicitly tells students to choose **"always"**, which is the accepted retry answer at lines `171, 206` (displayed at `student-app/src/main.tsx:779`).
- **Required Fix:**
  1. In `backend/src/ai.ts`, export `sanitizeHint(hint: string, acceptedAnswers: string[]): string` using `containsForbiddenAnswer()` (falling back to a neutral generic coaching hint if any accepted answer matches).
  2. In `backend/src/grading.ts:195–200`, collect accepted answers across BOTH the base question AND all `key.retryVariants` into `forbiddenAnswers`. Call `coachWrongAnswer(..., acceptedAnswers: forbiddenAnswers)` when `cycle === 0 && !isReflection && env.GEMINI_API_KEY`, and call `sanitizeHint(String(card.hint ?? ''), forbiddenAnswers)` on **all other retry paths** (`cycle > 0` or no Gemini key).
  3. In `tests/worker.test.mjs`, add regression tests covering BOTH bypass paths: (a) retry hint sanitization with `GEMINI_API_KEY` unset on `j_eng_01`, and (b) `cycle === 1` -> `cycle === 2` retry hint sanitization, plus direct verification that `j_eng_01`'s `"always"` rescue card hint is stripped.

### Blocker 2 — Demo Lock: In-Flight Request Race Condition
- **Evidence:** `student-app/src/DemoPreview.tsx:65–132`. If a `loadDemo()` request starts before the user clicks `🔒 Lock Demo`, its delayed `.then()` can execute `setNeedsParentAuth(false)` and `setLessons(d.lessons)`, restoring unlocked demo content after locking.
- **Required Fix:**
  1. In `student-app/src/DemoPreview.tsx`, add `loadAbortRef = useRef<AbortController | null>(null)` and a monotonic `loadEpochRef = useRef(0)` with a `cancelPendingLoad()` helper.
  2. Inside `loadDemo()`, abort any previous request, increment `loadEpochRef`, attach the new `AbortController.signal` to `api('demo/lessons', ...)`, and guard both `.then()` and `.catch()` with `if (c.signal.aborted || loadEpochRef.current !== epoch) return`.
  3. Inside `lockDemo()`, call `cancelPendingLoad()` immediately before `setLessons([])`, `setLoading(false)`, and `setNeedsParentAuth(true)`, while keeping the existing explicit `logoutFailed` warning + **Retry Lock Session** button if `parent/logout` fails.

## 4. Verification & Deployment Acceptance Criteria
- **Done When:**
  1. Both blockers above are fixed and committed cleanly to `ai-tuition-2027`.
  2. Backend `tsc --noEmit`, frontend `npm run build`, and `node --test tests/worker.test.mjs` all pass (**36/36+**).
  3. Final audit returns **`ACCEPTED`** with 0 open blockers.
  4. Staging worker (`poi-tuition-staging`) is deployed from `backend/` via `wrangler deploy -c wrangler.toml --env staging` and pushed to `origin/ai-tuition-2027` (with remote D1 verified at `0 XP`).

## 5. Live Staging Endpoints
- **Host:** `tuition-staging.joshuapoi.com`
  - Student App: `/` (John: `1216`, Joseph: `1114`)
  - Parent Demo Preview: `/demo/` (Passcode: `851227`)
  - Live Parent Tracker: `/parent/` (Passcode: `851227`)
