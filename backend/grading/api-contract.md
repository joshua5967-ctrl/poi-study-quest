# Phase 1A · Worker contract v1

This specifies Phase 1B behaviour. The Worker is the sole writer and grader. D1 owns progress. Sheets receives snapshots only.

## Authoring and publication

Validate both files offline as Draft 7, reject duplicate JSON keys and unknown fields. Use one skill per lesson version. Join on (lessonId, version, questionId). Require matching language, identical unique question ID sets and public role = private tag. Keep skillId stable across revisions of the same skill. Never mutate published content. Increment version for any edit.

Additional publication checks beyond JSON Schema:

- Confirm curriculum references and edition against the source. Require shaded <= parts. Review all display text, hints, widgets and IDs for answer leaks, markup, scripts or identifying data. Use plain text nodes only. Never interpret content as code, HTML, SVG, CSS or URLs.
- Each question has two distinct retry IDs and prompts, in cycle order. Review for the same skill and difficulty with changed examples. For each base and retry, normalize strings with NFC then trim outer whitespace. Compare exactly, case sensitive. Reject empty normalized strings, ambiguous options and overlapping correct and misconception matches. Choice answers use displayed option text. Exactly one option must match the key.
- For zh, explicitly review both forms for every key, including retries, e.g. [{"simplified":"学习","traditional":"學習","reviewed":true}]. Identical forms are allowed. No automatic conversion or fuzzy matching. Other languages use arrays of strings, including numeric strings.
- Give rescue cards unique misconceptionId values including one "default" with match []. Each retry maps the same IDs to its own wrong strings, including the empty default. Require disjoint matches per prompt. Resolve prerequisite references within the assigned level, reject cycles and use a foundationCard for a terminal skill.
- Store both validated objects in D1. Exclude private files from static builds, caches, source maps, analytics and logs. Build responses by selecting fields explicitly. Only the assigned prompt and selected hint or foundation text may leave the private assessment.

## Wire rules

Same-origin HTTPS only. No query parameters. POST requires application/json UTF-8, one object up to 8192 bytes. GET has no body. Reject extra, duplicate or missing fields. All responses use application/json and Cache-Control: no-store. Every success is 200. Shapes below use TypeScript notation, all fields required. Times are integer UTC epoch seconds. Counts are nonnegative integers. Day boundaries use Asia/Kuala_Lumpur.

Student POSTs including login require exact configured Origin. No cross-origin access. Except login and internal sync, require an active student and an unexpired, unrevoked session cookie. Bind every lookup to that student. Never take identity, clock, score, mastery, hints used, question selection or XP from the device.

Errors have exactly {"error":{"code":"INVALID_REQUEST"}} with the applicable code below. Never include secrets, submitted answers or stored receipts on errors.

| HTTP | Code and condition |
| --- | --- |
| 400 | INVALID_REQUEST for malformed JSON or shape |
| 401 | INVALID_LOGIN for any rejected credentials, UNAUTHENTICATED for missing or invalid session/service token |
| 403 | FORBIDDEN for origin or service scope failure |
| 404 | NOT_FOUND for unknown route or missing or foreign instance |
| 405 | METHOD_NOT_ALLOWED with Allow header |
| 409 | ATTEMPT_CONFLICT for changed payload or foreign ID, INSTANCE_USED for a different ID on a consumed instance |
| 410 | INSTANCE_EXPIRED for expired, withdrawn or superseded unsolved work |
| 413 / 415 | TOO_LARGE / UNSUPPORTED_MEDIA_TYPE |
| 422 | INVALID_ANSWER for empty, oversized or unavailable choice |
| 429 | RATE_LIMITED with Retry-After seconds |
| 500 / 503 | INTERNAL_ERROR / TEMPORARILY_UNAVAILABLE, outcome may be unknown |

### POST /api/auth/login

Request {loginName:string, password:string}, 1–64 and 1–256 Unicode code points respectively. Never trim passwords. Rate limit by account and network. Verify a salted adaptive password hash server side. Return {studentId:string, expiresAt:number}. Rotate to a fresh random 256-bit opaque token. Store only its SHA-256 digest in auth_sessions. Set cookie __Host-poi=<token> with Secure, HttpOnly, SameSite=Strict, Path=/ and Max-Age=43200. Revoke the presented prior session upon successful login. Never persist credentials or tokens in IndexedDB.

### POST /api/session/daily

Request {}. Issuance changes state. Response {day:string, item:Item|null} with day YYYY-MM-DD and null when no work remains. Return the same open item on repeat, including after reconnect. Close expired items before issuing another. Enforce one open item per student with the unique index and reread on races. Select due reviews oldest first, then assigned work for the student's level. Use server assignment order and public array order within each role. Issue diagnostic then practice then transfer. Reserve retention for due reviews. Pin each instance to the published version for 24 hours or until withdrawal.

~~~ts
type Item = {
  instanceId: string, expiresAt: number,
  lesson: Omit<PublicLesson, "questions">,
  questionId: string, role: "diagnostic" | "practice" | "transfer" | "retention",
  preStep: string, prompt: Prompt, hint: string | null, cycle: 0 | 1 | 2
}
~~~

PublicLesson and Prompt mean the public schema root and definitions.prompt. Use random opaque instance IDs. Show preStep before the prompt. For retries substitute only the selected variant prompt and the matched card's hint. Preserve the base role and preStep. Recover the hint from the previous receipt.

### POST /api/attempt/submit

Request {attemptId:string, instanceId:string, answer:string}. attemptId is a client-generated lowercase UUID v4. Use 1–500 Unicode code points for answer and the selected option text for choices. Validate and compare with the publication normalization rules.

~~~ts
type State = "new" | "learning" | "guided" | "provisional" |
             "retained" | "mastered" | "needs_review"
type Receipt = {
  acknowledged: true, attemptId: string, instanceId: string,
  submittedAt: number, correct: boolean, xpDelta: number,
  skillId: string, mastery: State,
  next: {kind: "daily"} | {kind: "retry", item: Item} |
        {kind: "prerequisite", lessonId: string, version: number} |
        {kind: "foundation", text: string}
}
~~~

1. Authenticate first. Compute request_hash as HMAC-SHA256 under a stable Worker secret over UTF-8 JSON.stringify([studentId,instanceId,answer]) using original strings. Look up attemptId **before** checking expiry or consumption. Same owner and digest returns the original stored Receipt even after expiry. Otherwise return 409 ATTEMPT_CONFLICT.
2. Verify ownership, consumption, validity and assigned review window. Grade from the pinned private key. Wrong at cycle 0 or 1 selects the matching misconception or default, closes this instance and issues the next linked retry atomically. Wrong at cycle 2 routes to the prerequisite lesson on the next daily call or displays the foundation card. End this chain. Never issue a third retry. On success return daily.
3. Commit the attempt with its exact receipt, closure, any next instance, mastery, reviews, one ledger entry (including zero) and two outbox rows together in a [D1 transactional batch](https://developers.cloudflare.com/d1/worker-api/d1-database/). Serialize issuance and submission per student using revision checks. Guard the first insert with the expected revision and open instance, forcing a constraint failure on mismatch (a zero-row update alone does not abort). Advance revision in the same batch. On races reread authoritative state and apply replay or conflict rules. Never acknowledge before commit. Sheets availability cannot block acknowledgement.

**Pilot scoring defaults.** Start new. Award xpPerIndependentCorrect only for a correct cycle-zero answer, once per student, skill and base question across versions, with a separate allowance per retention offset. Preserve stable question IDs. Guided retries earn zero and cannot establish independent mastery. Diagnostic or practice success sets learning. Independent transfer success sets provisional and replaces the schedule with days 3, 7 and 14 from that success. Only the earliest outstanding due offset can be completed. Independent retention success sets retained on days 3 and 7 and mastered on day 14. Wrong answers set guided during rescue, except a failed review sets needs_review and clears outstanding reviews. Correct retries leave guided or needs_review and require fresh independent transfer before scheduling. Exhausted rescue sets needs_review. Keep attempt history when replacing schedules. Do not assign ordinary practice to a skill with pending reviews or already mastered.

**Offline protocol.** Before sending, commit the exact body keyed by studentId and attemptId in IndexedDB. On storage failure show unsaved and retain input. Show pending until HTTP 200 with acknowledged true and both IDs matching. Only then remove that entry and refresh authoritative progress. Never add deltas locally. On restart, drain that student's queue before requesting work. Retry the identical body after reconnect, timeouts, malformed success, 429 or 5xx with exponential backoff capped at five minutes and respect Retry-After. On 401 pause until the same student logs in. Quarantine other 4xx for visible reconciliation without silently changing IDs or losing the answer. Never show another student's queue. Do not grade offline.

**Integrity.** Reject forged fields, unauthorized requests and impossible state transitions. Record unusual timing or replay patterns only as informational signals. Never use signals for penalties, access decisions or mastery. Never ship a grading key or explanatory tutor note.

### GET /api/dashboard/summary

No body. Current student only. Return {day:string, xpTotal:number, attemptsToday:number, correctToday:number, reviewsDue:number, skills:Array<{skillId:string, mastery:State, nextDueAt:number|null}>}. Use the daily date format. Sum ledger deltas and count committed attempts including retries since local midnight. Count incomplete offsets due now. Sort assigned skills by skillId, default to new, and use the earliest incomplete deadline or null. Empty counts are zero.

### POST /api/sync/sheets

Internal service only. Require Authorization: Bearer <service-token> with sheets:sync scope. Reject browser origins and student cookies. Scheduled Worker invokes the same handler hourly. Request {limit:number} integer 1–100 outbox rows. Return {claimed:number, sent:number, deferred:number} where sent + deferred = claimed. Zero is valid. A partial batch returns 200 with deferred count. Use 503 if claim or settlement is unavailable.

Atomically claim available unsent rows with absent or expired leases for 300 seconds using a unique lease ID. Group by configured spreadsheet ID. Use [values.batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/batchUpdate) with RAW values in a reserved Data tab, row row_id + 1, allowing gaps. Keep row positions fixed, preallocate capacity and use separate views for sorting. Never append on replay.

- Parent Tracker 2027 columns A–F contain studentId (opaque), submittedAt, skillId, mastery, xpTotal, nextDueAt (blank if none).
- Attempt Archive 2027 columns A–I contain attemptId, studentId, submittedAt, lessonId, version, questionId, cycle, correct, xpDelta.

Freeze these payloads at commit. Never export answers, names, auth material, private rules or integrity signals. Mark sent only after confirmed range writes under the current lease. On uncertainty or failure clear the owned lease, increment retry_count, store a sanitized code and retry after min(86400, 60 × 2^retry_count) seconds. A crash permits replay after lease expiry to the same cells. Never import Sheets edits into D1.
