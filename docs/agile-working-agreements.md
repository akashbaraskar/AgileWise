# AgileWise — Agile Working Agreements

## 1. Purpose

These working agreements establish lightweight, disciplined Scrum practices tailored for AgileWise's six two-week Sprints, ensuring high specification quality, clean JavaScript implementation, and predictable delivery.

---

## A. Definition of Ready (DoR)

A User Story **must not** enter a Sprint unless all of the following conditions are met:
1. **Clear Story Format:** Written in *As a [role], I want [functionality], So that [business benefit]* format (`US-xxx`) and linked to a valid `EPIC-xxx` and `FR-xxx`.
2. **Testable Acceptance Criteria:** Has at least 2–3 measurable *Given / When / Then* criteria (`AC-xxx`), including negative/error cases.
3. **Sized Appropriately:** Estimated using Fibonacci story points (`1, 2, 3, 5, 8`). Stories estimated at `13` points must be split before Sprint commitment.
4. **Dependencies Identified:** Technical and upstream story dependencies are resolved or scheduled earlier in the dependency chain.
5. **Ambiguities Resolved:** If derived from a stakeholder requirement, high-severity AI ambiguity flags have been clarified or captured as explicit assumptions.
6. **API & Schema Alignment:** Data contracts align with [architecture.md](./architecture.md) and [database-design.md](./database-design.md).

---

## B. Definition of Done (DoD)

A User Story **must not** be marked `Done` until all of the following are verified:
1. **Code Complete (JavaScript Only):** Implemented cleanly in pure `.js`/`.jsx` (zero TypeScript/TSX), adhering to modular separation (`routes -> validators -> controllers -> services -> models` and `pages -> components/hooks -> services/context`).
2. **Validation & RBAC Enforced:** Server-side input validation and `authenticate` + `requireProjectMember` + `authorize(permission)` checks implemented and verified.
3. **Security Hygiene:** No secrets, tokens, or `GEMINI_API_KEY` exposed in `client/`, logs, or error payloads; inputs sanitized.
4. **UI States Handled:** Frontend views handle loading, empty, error, and role-restricted states cleanly across desktop and tablet viewports.
5. **Acceptance Criteria Verified:** Every `AC-xxx` associated with the story passes (via automated tests and/or Postman + UI verification).
6. **Lint & Tests Passing:** `eslint` passes with zero errors and relevant Jest/Supertest + Vitest/RTL suites pass without skipped assertions.
7. **Documentation Updated:** `README.md`, Postman collection, or `docs/` updated if any endpoint or behavior changed.

---

## C. Sprint Planning Process

- **Cadence:** Day 1 of each 2-week Sprint (60–90 minutes).
- **Inputs:** Prioritized Product Backlog, historical/target capacity (~18–22 points), unresolved dependencies, and any rollover items from the prior Sprint.
- **Activities:**
  1. Confirm the **Sprint Goal** aligned with the release roadmap.
  2. Pull top-ranked, `Ready` stories matching capacity without exceeding realistic solo-developer throughput.
  3. Break selected stories into initial engineering/QA tasks (`frontend`, `backend`, `database`, `testing`).
  4. Lock Sprint scope and start the Sprint in AgileWise.

---

## D. Daily Scrum Process

- **Cadence:** Daily 10-minute self-check / standup log (or team sync if collaborators join).
- **Three Focus Questions:**
  1. *What did I complete since yesterday toward the Sprint Goal?*
  2. *What is the highest-priority task I am advancing today?*
  3. *Are there any blockers, ambiguities, or schema/API risks?*
- **Rule:** Update Kanban task statuses (`To Do` -> `In Progress` -> `In Review` -> `Blocked` -> `Done`) daily so progress remains accurate.

---

## E. Sprint Review Process

- **Cadence:** Final day of each 2-week Sprint (45 minutes).
- **Activities:**
  1. Demonstrate completed User Stories end-to-end against live UI, MongoDB Atlas, and Postman endpoints.
  2. Verify each story's Acceptance Criteria (`AC-xxx`).
  3. Collect Stakeholder Feedback directly in AgileWise (`EPIC-011` once implemented, or planning notes in early sprints).
  4. Formally complete the Sprint, recording completed points and rolling unfinished stories back to the Product Backlog.

---

## F. Sprint Retrospective Process

- **Cadence:** Immediately following Sprint Review (30 minutes).
- **Format:** *Start / Stop / Continue* (or *What went well / What slowed delivery / Concrete improvement action*).
- **Output:** Select **1–2 actionable process or tooling improvements** (e.g., tighter Gemini prompt fixtures, reusable React form hooks, earlier Postman test scripting) to apply in the next Sprint.

---

## G. Product Backlog Refinement Process

- **Cadence:** Mid-Sprint (Weeks 1 & 2, ~45 minutes).
- **Activities:**
  1. Review newly submitted Stakeholder Requirements and AI ambiguity reports.
  2. Split oversized (`13`-point) stories into smaller vertical slices (`2–5` points).
  3. Add missing negative-case Acceptance Criteria (`Given / When / Then`).
  4. Re-rank Product Backlog priorities ahead of the next Sprint Planning session.

---

## H. Bug and Change Management Process

1. **In-Sprint Defects (P1/P2):**
   - Bugs discovered in stories from the *current* Sprint are fixed immediately under the active Sprint before marking the parent story `Done`.
   - Regression tests are added to prevent recurrence.
2. **Post-Sprint Bugs:**
   - Logged in the Product Backlog with reproduction steps and severity (`Critical`, `High`, `Medium`, `Low`). Critical security/data-loss bugs preempt upcoming Sprint capacity; minor bugs are prioritized by the Product Owner.
3. **Scope Changes:**
   - Stakeholders submit scope requests via **Stakeholder Feedback** (`change_request`) or new **Requirements**.
   - Mid-Sprint scope additions are discouraged unless an equivalent point value is swapped out to preserve Sprint Goal integrity.
4. **Requirement Revisions:**
   - Any change to an already-approved Requirement requires reviewing linked Epics, Stories, and Acceptance Criteria in the Traceability Matrix before implementation continues.
