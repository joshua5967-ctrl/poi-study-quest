# Poi Study Quest — Workflow & Architecture Specification

Permanent 1-Tap URL: `https://joshua5967-ctrl.github.io/poi-study-quest/`
Master Tracker Sheet: `https://docs.google.com/spreadsheets/d/1u9pmhBCpSxw48nauOZvDEV-twYEp2oSn2rLcX-hgwiE/edit`

## 1. Learners & Weak-Spot Focus
- **John (Standard 3 → Standard 4, Malaysian KSSR SK):**
  - Round 1: Math (multiplication, division, fractions, word problems, place value)
  - Round 2: Chinese Foundation (20-min practice: high-frequency characters, pinyin, compound words, daily sentences)
  - Round 3: Bahasa Melayu & Science
- **Joseph (Standard 6 → Form 1, Malaysian KSSM):**
  - Round 1: Bahasa Melayu (tatabahasa, imbuhan, pemahaman, bina ayat)
  - Round 2: Chinese Mastery (15-min practice: sentence connectors, reading comprehension, guided writing)
  - Round 3: Form 1 Science (scientific method, variables, cells, density, matter, energy)

## 2. Anti-Cheat & Passing Gate Rules
- **10:00 AM MYT (UTC+8) Time-Lock:** Quizzes published the evening before stay locked behind a countdown screen until `unlockAtISO` (10:00 AM MYT), verified against network time with device clock fallback.
- **80% Passing Gate (10/12):** Below 80%, the 11:15 AM gaming block stays LOCKED; the player must retry missed questions with shuffled options/tiles.
- **3-Second Read Guard:** Multiple-choice answers unlock after 3 seconds so players cannot blind-tap.
- **Live Telemetry:** Every answered question and session status update is sent to the Google Sheets Web App (`config.json` -> `webhookUrl`).
- **Verification Fallback:** Completion screen also displays a daily Dad Verification Code, elapsed duration, attempt count, and 1-tap WhatsApp / Copy report buttons.

## 3. Automated Schedules
- **Sun–Thu ~8:30 PM MYT:** Review recent mistakes in `Question_Log`, generate tomorrow's `sessions/YYYY-MM-DD.json` with a 10:00 AM MYT lock, update `config.json`, and run `node C:\Users\joshu\poi-study-quest\publish.mjs`.
- **Mon–Fri ~10:00 AM MYT:** Send the 1-tap unlock reminder to WhatsApp group **Family with Kids**.
- **Friday ~6:00 PM MYT:** Analyze `Question_Log` and deliver a Weekly Progress Report with weak-spot recommendations for next week.
