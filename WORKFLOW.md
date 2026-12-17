# Poi Study Quest v3 — Full Family Tutor System Specification

Permanent 1-Tap URL: `https://joshua5967-ctrl.github.io/poi-study-quest/`
Parent Demo URL (Unlocked, Not Logged): `https://joshua5967-ctrl.github.io/poi-study-quest/?demo=dad2026`
Master Tracker Sheet (Private): `https://docs.google.com/spreadsheets/d/1u9pmhBCpSxw48nauOZvDEV-twYEp2oSn2rLcX-hgwiE/edit`

## 1. Learners, Question Volume & Adaptive Difficulty (v3)
- **Daily Core Quest (Mon–Sun, 10:00 AM MYT unlock; 80% Pass = 20/25):**
  - **John (Standard 3 → Standard 4, KSSR SK — 25 Core Questions across 5 Rounds):** Math (5), Chinese (5), Bahasa Melayu (5), Science (5), English (5).
  - **Joseph (Standard 6 → Form 1, KSSM — 25 Core Questions across 5 Rounds):** Form 1 Math (5), Bahasa Melayu (5), Chinese (5), Form 1 Science (5), English (5).
- **Mandatory Morning Unlock Gate (11:15 AM Gaming):**
  - Core Quest ≥80% (20/25) + all **5 Life Quests** (with mandatory written reason) + all **12 Speaking Labs** (5 Chinese, 5 Bahasa Melayu, 2 Practice Together brothers demos; all 10 solo items require Listen First).
- **Afternoon Builder Lab (Fri–Sun only, 4:00–5:30 PM):**
  - Included only on Friday–Sunday sessions (omitted Mon–Thu) and never blocks the morning gaming gate.

## 2. Mandatory v3 Content & Audit Rules
- **Math input-only:** All Math main and `retryVariant` questions must be `type: "input"` (zero MCQ). Single-word BM/Chinese/Science/English answers also use `type: "input"`.
- **Chinese Simplified + Traditional (`简体 + 繁体`):** All Chinese input and builder `acceptedAnswers` must accept both Simplified and Traditional forms.
- **Zero Answer Leakage:** No leaks in `players.<boy>.desc`, `q.topic`, `wordPreview`, `explain`, `tutor.concept`, `workedExample`, `microCheck`, `retryVariant`, SVGs, Life Quests, or Speaking Labs.
- **Schema & Balance:** Supported types only (`input`, `mcq`, `multi`, `builder`, `match` — never `order`), valid `svgId`s against `SVG_LIB`, 12/13 `microCheck` A/B balance, distinct `retryVariant` answers, 1-based multi-select explanations, and `seededShuffle` MCQ display slot variation between Attempt 1 and Attempt 2.

## 3. Mandatory Pre-Publish Audit Gate (Hybrid Drive + Antigravity CLI `agy` + GitHub Actions CI)
- **Approved Workflow (Updated 2026-12-15, replacing Codex CLI):**
  1. **Google Drive (`03_Agent_Handoff`) = Permanent Handoff Hub:** Store raw `sessions-YYYY-MM-DD.json`, `TO_ANTIGRAVITY_PACKET — Poi Study Quest`, and `FROM_ANTIGRAVITY_REPORT — Poi Study Quest`.
  2. **Independent Read-Only Audit via Antigravity CLI (`agy`):** Run a fresh read-only audit on `JoshuaPoiAsus` using `agy -p "<full v3 audit checklist>" --model gemini-4-neon-high --mode plan` (do **not** use Codex CLI). Fix all blocking findings and re-run until `agy` returns **Verdict: PASS** with 0 blocking findings.
  3. **Log & Publish to GitHub `main`:** Record verified byte size, SHA256, commit hash, and CI status in `FROM_ANTIGRAVITY_REPORT — Poi Study Quest`, then push `sessions/YYYY-MM-DD.json` and `config.json` to `main`, triggering `.github/workflows/ci-study-quest.yml` and GitHub Pages auto-deploy.
  4. **Confirm to Joshua:** Share adaptive summary, verified SHA256, commit hash, audit verdict, Drive links, and the clickable Parent Demo Link.
