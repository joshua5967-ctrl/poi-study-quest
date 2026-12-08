# Poi Study Quest — Workflow & Architecture Specification

Permanent 1-Tap URL: `https://joshua5967-ctrl.github.io/poi-study-quest/`
Master Tracker Sheet: `https://docs.google.com/spreadsheets/d/1u9pmhBCpSxw48nauOZvDEV-twYEp2oSn2rLcX-hgwiE/edit`

## 1. Learners, Question Volume & Adaptive Difficulty
- **10 Questions per Subject per Day:**
  - **John (Standard 3 → Standard 4, Malaysian KSSR SK — 40 Questions across 4 Rounds, 80% Pass = 32/40):**
    - Round 1: Math (10 questions)
    - Round 2: Chinese Foundation (10 questions: characters, pinyin, compound words, daily sentences)
    - Round 3: Bahasa Melayu (10 questions)
    - Round 4: Science (10 questions)
  - **Joseph (Standard 6 → Form 1, Malaysian KSSM — 30 Questions across 3 Rounds, 80% Pass = 24/30):**
    - Round 1: Bahasa Melayu (10 questions: tatabahasa, imbuhan, pemahaman, bina ayat)
    - Round 2: Chinese Mastery (10 questions: sentence connectors, reading comprehension, guided writing)
    - Round 3: Form 1 Science (10 questions: variables, cells, density, matter, energy)
- **Progressive Difficulty Rule:**
  - Review `Question_Log` and `Live_Status` each evening before generating the next day's quiz.
  - Step up difficulty in small daily increments **only** when a subject shows ≥90% first-attempt accuracy and fast completion time (too easy).
  - Hold difficulty steady and reinforce missed topics whenever accuracy is below 80% or requires retries.

## 2. Anti-Cheat & Passing Gate Rules
- **10:00 AM MYT (UTC+8) Time-Lock:** Quizzes published the evening before stay locked until `unlockAtISO` (10:00 AM MYT).
- **80% Passing Gate (John: 32/40, Joseph: 24/30):** Below 80%, the 11:15 AM gaming block stays LOCKED; missed questions must be retried with shuffled options/tiles.
- **3-Second Read Guard & Live Telemetry:** 3s read pause on MCQs; live logging to Google Sheets via `config.json` -> `webhookUrl`.

## 3. Automated Schedules
- **Sun–Thu ~8:30 PM MYT:** Analyze `Question_Log`, generate tomorrow's `sessions/YYYY-MM-DD.json` (40 Qs for John, 30 Qs for Joseph) with adaptive difficulty and 10:00 AM MYT lock, update `config.json`, and run `node C:\Users\joshu\poi-study-quest\publish.mjs`.
- **Mon–Fri ~10:00 AM MYT:** Send the unlock ping to Messenger **Poi Family Group Chat** (primary), falling back to WhatsApp **Family with Kids** (secondary).
- **Friday ~6:00 PM MYT:** Analyze `Question_Log` and deliver a Weekly Progress Report.
