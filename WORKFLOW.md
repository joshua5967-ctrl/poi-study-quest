# Poi Study Quest v2 — Full Family Tutor System Specification

Permanent 1-Tap URL: `https://joshua5967-ctrl.github.io/poi-study-quest/`
Master Tracker Sheet: `https://docs.google.com/spreadsheets/d/1u9pmhBCpSxw48nauOZvDEV-twYEp2oSn2rLcX-hgwiE/edit`

## 1. Learners, Question Volume & Adaptive Difficulty (v2 Pilot)
- **Trimmed Core Question Volume (with Micro-Tutor enabled so sessions fit comfortably inside 10:15–11:15 AM):**
  - **John (Standard 3 → Standard 4, KSSR SK — 20 Core Questions across 4 Rounds, 80% Pass = 16/20):**
    - Round 1: Math (5) | Round 2: Chinese Foundation (5) | Round 3: Bahasa Melayu (5) | Round 4: Science (5)
  - **Joseph (Standard 6 → Form 1, KSSM — 15 Core Questions across 3 Rounds, 80% Pass = 12/15):**
    - Round 1: Bahasa Melayu (5) | Round 2: Chinese Mastery (5) | Round 3: Form 1 Science (5)
- **Progressive Difficulty & Delayed Mastery Rule:**
  - Judge mastery from **1st-attempt accuracy** and **2-day delayed independent checks** (not just assisted retries).
  - Step up difficulty in small increments only when a subject shows ≥90% first-attempt accuracy and steady completion time.

## 2. v2 Tutor Pillars
- **Pillar 1 — Socratic Micro-Tutor + Isomorphic Retry:**
  - Missing a question with `tutor` metadata opens: (1) inline SVG diagram + 2-sentence Concept Card + worked example, (2) 1-step Logic Micro-Check, (3) Attempt #2 swaps in a fresh `retryVariant` testing the exact same concept with new numbers/sentences.
  - Sentence builders support `acceptedAnswers[]` so valid word orders (e.g., `我 早上 学 华语` / `早上 我 学 华语`) are both accepted.
- **Pillar 2 — Optional Speaking Lab (`zh-CN` & `ms-MY`):**
  - Listen (1.0x / Slow 0.8x) via `speechSynthesis` + Speak via Android Chrome `webkitSpeechRecognition` with 3-try gentle pass or "Practised Aloud" self-report. Kept **outside** the 80% gaming gate.
- **Pillar 3 — Twice-Weekly "Future Great Man" Life Quest (Tue & Thu, ~5 min):**
  - Rotates across Moral/Attitude, Money Management, Basic Engineering/Tech/AI Literacy, and Communication.
  - Concrete choice for John, trade-off for Joseph + 1 short ungraded reason logged to `Tutor_Insights` for dinner-table discussion.
- **Pillar 4 — Reliability & Remote Workspace Hub:**
  - `publish.mjs` validates JSON and publishes `sessions/*.json` BEFORE `config.json`.
  - Client queues telemetry locally with stable `eventId`s and retries; Apps Script uses `LockService` + `CacheService` dedup + formula-injection escaping (`'`).
  - `RESET` button clicks log a `RESET` marker to `Tutor_Insights`.

## 3. Mandatory Pre-Publish Audit Gate (Codex CLI 6.3 Astra Medium)
- **REQUIRED ON EVERY DAILY BUILD (NO EXCEPTIONS):** Before finalizing, publishing, or closing/locking the tutor link for next-day 10:00 AM standby, send every new daily quest (`sessions/YYYY-MM-DD.json`) and any `index.html` / UI edits to **Codex CLI (`gpt-6.3-astra` / 6.3 Astra, medium reasoning)** on `JoshuaPoiAsus` for a full audit check covering:
  1. **Schema & Renderer Compatibility:** Every question `type` is natively supported by `index.html` (`input`, `mcq`, `multi`, `builder`, `match` — never unsupported types like `order`), with all required fields (`tiles`, `options`, `pairs`, `acceptedAnswers`, `answerText`, `secondTry`, `preStep`) intact.
  2. **Answer & Language Accuracy:** All Math/Science/BM/English/Chinese answers verified; Chinese fill-in-the-blank answers accept **both 简体 and 繁体** (`acceptedAnswers` + `toSimplifiedZh`).
  3. **UI/Layout & JS Integrity:** Zero syntax errors, broken buttons, squished cards, or missing choices.
  4. **v3 Rules & Gate Check:** 25 Core Qs/boy (5/subject), 5 Life Quests, 12 Speaking Labs, correct `unlockAtISO` (10:00 AM MYT).
- Only after Codex CLI passes clean (all flagged bugs fixed and re-verified) may `publish.mjs` be run to push to GitHub `main`, lock the tutor link for next-day standby, and confirm to Joshua.

## 4. Automated Schedules
- **Daily ~9:00 AM MYT:** Send today's kid-friendly holiday schedule to Messenger **Poi Family Group Chat** (WhatsApp fallback).
- **Sun–Thu ~8:30 PM MYT:** Review `Question_Log` + `Tutor_Insights`, generate tomorrow's v2 session JSON (20 Qs John, 15 Qs Joseph, with Micro-Tutor + Isomorphic Retries + Tue/Thu Life Quest + Speaking Lab) time-locked until 10:00 AM MYT, and publish via `JoshuaPoiAsus`.
- **Mon–Fri ~10:00 AM MYT:** Send unlock reminder to Messenger **Poi Family Group Chat** (WhatsApp fallback).
- **Fridays ~6:00 PM MYT:** Analyze `Question_Log` + `Tutor_Insights`, create a Weekly Parent Brief Google Doc, and share highlights + dinner-table prompts.
