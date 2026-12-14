# POI AI Tuition · Phase 1A

Four weeks, 60–90 minutes per boy each day. The two pilots run in parallel. This workspace defines the content and software contracts. The app and Worker still need to be built.

| Learner | curriculum / yearLevel | Pilot subjects and language |
| --- | --- | --- |
| John | KSSR Semakan / Standard 4 | Mathematics (en, DLP), Chinese (zh, BC SK L2, both scripts), Science (en, DLP) |
| Joseph | KP2027 / Tingkatan 1 | Mathematics (en, DLP), Bahasa Melayu (ms, including KOMSAS), Science (en, DLP, *Science Form 1 Synergy*) |

## Authoring the six units

For each unit, create a matching pair of Draft 7 JSON documents. Start version at 1. Use lowercase IDs beginning with a letter, for example std4-math-fractions. Record the 2027 edition, verified spCode and textbookRef. Keep learner names out of lesson IDs.

- [Public lesson](curriculum/schemas/public-lesson.schema.json) contains the lesson, widget settings and prompts. Include at least one diagnostic, practice, transfer and retention question each. Use a plain preStep instruction such as “Identify the equal parts first.”
- [Private assessment](curriculum/schemas/private-assessment.schema.json) contains the keys, rescue cards, two retries per question and mastery settings. Match lessonId, version, language and every questionId. Keep this file on the server.
- [API contract](backend/grading/api-contract.md) defines the extra checks for each pair, login, daily work, submission receipts, progress and scheduled exports.
- [D1 tables](backend/database/schema.sql) store lessons, sessions, attempts, progress and pending exports. The Worker grades answers. Sheets receives copies for the parent.
- [Widget interfaces](student-app/animation-widgets/widget-interfaces.ts) define the four local animations and tablet controls.

## Phase 1B

1. Validate the six pairs together and review both Chinese scripts, retry difficulty and answer privacy.
2. Build the Worker and apply the D1 schema in a test environment. Check session isolation, concurrent submissions, XP and the 3/7/14-day reviews.
3. Build the tablet app and widgets. Check touch controls, reduced motion and offline recovery after a lost receipt.
4. Test scheduled exports with synthetic data and duplicate deliveries. Review security and grading before using student data.
