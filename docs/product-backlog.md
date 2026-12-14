# AgileWise — Prioritized Product Backlog

## 1. Prioritization Methodology

AgileWise uses a **two-dimensional prioritization model** so business urgency is never confused with technical build order:

1. **MoSCoW Business Priority (Release Scope):**
   - **Must Have:** Essential for the MVP to deliver its core promise (Requirement intake -> Gemini AI analysis -> Human-approved Backlog -> Sprint/Kanban execution -> Traceability & KPI visibility).
   - **Should Have:** High-value usability and governance features included in MVP Sprints where capacity permits (e.g., profile password change, ambiguity resolution notes, bulk sprint assignment, stakeholder feedback triage, Epic/Sprint progress widgets).
   - **Could Have:** Desirable enhancements deferred cleanly to post-MVP (`US-037`, `US-038`, `US-039`).
   - **Won't Have for MVP:** Enterprise/export extensions intentionally excluded from the initial 6-Sprint release (`US-040`, `US-041`).
2. **Implementation Priority (`High`, `Medium`, `Low`):** Guides sequencing within the backlog alongside dependency ordering.

### Why Business Priority != Technical Dependency
- **Example 1:** *AI Requirement Analysis (`EPIC-004`)* is AgileWise's #1 differentiator (top business priority), yet it **cannot** be built in Sprint 1 because it technically depends on JWT Authentication, Project isolation (`EPIC-001`, `EPIC-002`), and Requirement persistence (`EPIC-003`).
- **Example 2:** *Stakeholder Feedback (`EPIC-011`)* has high stakeholder visibility, yet is sequenced in Sprint 6 after core Requirements, Stories, and Sprints exist so feedback can target real artifacts.

### Rationale for Critical Feature Prioritization
- **Auth, RBAC & Multi-Project Isolation (`US-001`–`US-006`):** Placed first as `Must Have / High` because every requirement, AI run, and backlog item must be securely scoped by `projectId` and user role.
- **Requirement Lifecycle (`US-007`–`US-010`):** `Must Have / High` because raw unstructured requirements are the mandatory input to Gemini analysis.
- **Server-Side Gemini AI Analysis & Ambiguity Detection (`US-013`–`US-019`):** `Must Have / High` because transforming raw prose into classified, ambiguity-checked candidate Epics, Stories, and GWT Acceptance Criteria is AgileWise's core value proposition.
- **Human-in-the-Loop Proposal Approval (`US-020`):** `Must Have / High` to enforce product governance—preventing unvetted AI output from corrupting the Product Backlog.
- **Backlog, Sprint Planning & Kanban Execution (`US-024`–`US-031`):** `Must Have / High` to close the loop from Requirement Engineering into daily Sprint execution.
- **Traceability Matrix (`US-032`) & Overview Dashboard (`US-035`):** Included in MVP so teams can verify requirement coverage and delivery health end-to-end.

---

## 2. Story Point Estimation Strategy

- **Scale:** Modified Fibonacci (`1, 2, 3, 5, 8, 13`).
- **Basis:** Relative effort combining four dimensions—**domain complexity**, **full-stack implementation effort** (Mongoose + Express + React), **automated/Postman testing effort**, and **technical uncertainty** (e.g., Gemini structured JSON parsing).
- **Not Hours:** Story points measure relative size, not clock hours.
- **Sprint Readiness Rule:** Any candidate story estimated at **13 points** is decomposed before entering a two-week Sprint. All MVP stories (`US-001`–`US-036`) are sized between **2 and 5 points**, keeping Sprint capacity predictable (~18–22 points per 2-week Sprint for a solo developer).

### Major Estimation Decisions
- **2-Point Stories (`US-004`, `US-011`, `US-012`, `US-016`, `US-017`):** Focused single-resource updates or secondary UI panels built atop an existing model and auth pipeline (e.g., profile update, deleting unlinked drafts, source tagging, resolving ambiguity flags).
- **3-Point Stories (e.g., `US-001`, `US-002`, `US-006`, `US-008`–`US-010`, `US-014`, `US-015`, `US-018`, `US-019`, `US-021`–`US-023`, `US-025`, `US-026`, `US-029`–`US-031`, `US-033`, `US-034`, `US-036`):** Standard full-stack vertical slices involving Mongoose schema/query logic, validator rules, RBAC checks, and dedicated React UI workflows.
- **5-Point Stories (`US-003`, `US-005`, `US-007`, `US-013`, `US-020`, `US-024`, `US-027`, `US-028`, `US-032`, `US-035`):** Higher complexity due to cross-cutting security (`US-003` RBAC middleware + frontend guards), multi-collection side effects (`US-005` project + membership, `US-020` AI proposal promotion across 4 collections, `US-028` sprint rollover), external AI integration (`US-013` Gemini JSON schema + rollback), or graph/aggregation queries (`US-032` RTM, `US-035` Dashboard KPIs).
- **8-Point Story (`US-041` — Future Scope):** Custom project role & permission override matrix UI involves complex interactive permission editing and edge-case testing; deferred cleanly to post-MVP (`v1.2`).
- **Why AI Analysis (`EPIC-004` + `EPIC-005` + `EPIC-006`) Was Split Across Multiple 2–5 Point Stories:** Instead of one 13-point monolithic "AI Engine" story, AI execution (`US-013`), classification/priority (`US-014`), ambiguity detection (`US-015`), audit/rollback (`US-017`), candidate Epic/Story generation (`US-018`), candidate AC generation (`US-019`), and backlog approval (`US-020`) were decomposed so each slice is independently testable.

---

## 3. MVP Product Backlog (`US-001` to `US-036` — 123 Story Points)

| Rank | Story ID | Epic | Title | MoSCoW | Impl. Priority | Points | Scope | Planned Sprint |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :---: |
| 1 | `US-001` | `EPIC-001` | User Registration | Must Have | High | 3 | MVP | Sprint 1 |
| 2 | `US-002` | `EPIC-001` | User Login and JWT Session | Must Have | High | 3 | MVP | Sprint 1 |
| 3 | `US-005` | `EPIC-002` | Create, List, Update & Archive Projects | Must Have | High | 5 | MVP | Sprint 1 |
| 4 | `US-003` | `EPIC-001` | Project-Scoped RBAC Enforcement | Must Have | High | 5 | MVP | Sprint 1 |
| 5 | `US-006` | `EPIC-002` | Invite Project Members & Manage Roles | Must Have | High | 3 | MVP | Sprint 1 |
| 6 | `US-004` | `EPIC-001` | User Profile View & Password Update | Should Have | Medium | 2 | MVP | Sprint 1 |
| 7 | `US-007` | `EPIC-003` | Submit Unstructured Stakeholder Requirement | Must Have | High | 5 | MVP | Sprint 2 |
| 8 | `US-008` | `EPIC-003` | View, Search & Filter Project Requirements | Must Have | High | 3 | MVP | Sprint 2 |
| 9 | `US-009` | `EPIC-003` | Inspect & Edit Requirement Details | Must Have | High | 3 | MVP | Sprint 2 |
| 10 | `US-010` | `EPIC-003` | Manage Requirement Lifecycle Status | Must Have | High | 3 | MVP | Sprint 2 |
| 11 | `US-012` | `EPIC-003` | Requirement Source Context & Metadata Tagging | Should Have | Medium | 2 | MVP | Sprint 2 |
| 12 | `US-011` | `EPIC-003` | Archive or Delete Unapproved Requirements | Should Have | Low | 2 | MVP | Sprint 2 |
| 13 | `US-013` | `EPIC-004` | Trigger Server-Side Gemini AI Analysis | Must Have | High | 5 | MVP | Sprint 3 |
| 14 | `US-014` | `EPIC-004` | View Functional/NFR Classification & Priority Suggestion | Must Have | High | 3 | MVP | Sprint 3 |
| 15 | `US-015` | `EPIC-004` | Detect Ambiguities, Gaps & Completeness Score | Must Have | High | 3 | MVP | Sprint 3 |
| 16 | `US-017` | `EPIC-004` | AI Run Audit History & Graceful Error Recovery | Must Have | High | 2 | MVP | Sprint 3 |
| 17 | `US-018` | `EPIC-005` | AI Candidate Epic & User Story Generation Preview | Must Have | High | 3 | MVP | Sprint 3 |
| 18 | `US-019` | `EPIC-006` | AI Candidate Acceptance Criteria Generation Preview | Must Have | High | 3 | MVP | Sprint 3 |
| 19 | `US-016` | `EPIC-004` | Track and Resolve Ambiguity Clarification Questions | Should Have | Medium | 2 | MVP | Sprint 3 |
| 20 | `US-020` | `EPIC-005` | Review, Edit & Approve AI Proposals into Product Backlog | Must Have | High | 5 | MVP | Sprint 4 |
| 21 | `US-021` | `EPIC-005` | Manual Epic Creation, Editing & Story Rollup | Must Have | High | 3 | MVP | Sprint 4 |
| 22 | `US-022` | `EPIC-005` | Manual User Story Creation, Editing & Estimation | Must Have | High | 3 | MVP | Sprint 4 |
| 23 | `US-023` | `EPIC-006` | Manage & Verify Story Acceptance Criteria | Must Have | High | 3 | MVP | Sprint 4 |
| 24 | `US-024` | `EPIC-007` | View, Filter & Reorder Prioritized Product Backlog | Must Have | High | 5 | MVP | Sprint 4 |
| 25 | `US-025` | `EPIC-007` | Bulk Assign Ready Backlog Stories to a Sprint | Should Have | Medium | 3 | MVP | Sprint 4 |
| 26 | `US-026` | `EPIC-008` | Create and Configure Time-Boxed Sprints | Must Have | High | 3 | MVP | Sprint 5 |
| 27 | `US-027` | `EPIC-008` | Plan Sprint Scope with Live Capacity Tracking | Must Have | High | 5 | MVP | Sprint 5 |
| 28 | `US-028` | `EPIC-008` | Start and Complete Sprint with Unfinished Story Rollover | Must Have | High | 5 | MVP | Sprint 5 |
| 29 | `US-029` | `EPIC-009` | Decompose Sprint Stories into Tasks & Assign Owners | Must Have | High | 3 | MVP | Sprint 5 |
| 30 | `US-030` | `EPIC-009` | View Active Sprint Kanban Board | Must Have | High | 3 | MVP | Sprint 5 |
| 31 | `US-031` | `EPIC-009` | Transition Task Status & Filter Kanban Board | Must Have | High | 3 | MVP | Sprint 5 |
| 32 | `US-035` | `EPIC-012` | Role-Tailored Project Overview KPI Dashboard | Must Have | Medium | 5 | MVP | Sprint 6 |
| 33 | `US-032` | `EPIC-010` | Requirement Traceability Matrix (RTM) & Coverage Gap Detection | Should Have | Medium | 5 | MVP | Sprint 6 |
| 34 | `US-033` | `EPIC-011` | Submit Stakeholder Feedback on Project Artifacts | Should Have | Medium | 3 | MVP | Sprint 6 |
| 35 | `US-034` | `EPIC-011` | Triage and Resolve Stakeholder Feedback | Should Have | Medium | 3 | MVP | Sprint 6 |
| 36 | `US-036` | `EPIC-012` | Active Sprint Progress & Epic Completion Tracking | Should Have | Medium | 3 | MVP | Sprint 6 |

---

## 4. Future Scope Backlog (`US-037` to `US-041` — 26 Story Points, Unscheduled)

| Rank | Story ID | Epic | Title | MoSCoW | Impl. Priority | Points | Scope | Target Release |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 37 | `US-037` | `EPIC-010` | Downstream Impact Alerts on Requirement Revision | Could Have | Low | 5 | Future Scope | Post-MVP v1.1 |
| 38 | `US-038` | `EPIC-011` | Convert Accepted Feedback into Requirement or Story | Could Have | Low | 3 | Future Scope | Post-MVP v1.1 |
| 39 | `US-039` | `EPIC-012` | Multi-Sprint Velocity & Burndown Trend Charts | Could Have | Low | 5 | Future Scope | Post-MVP v1.1 |
| 40 | `US-040` | `EPIC-012` | Export Requirements & RTM Report (CSV/PDF) | Won't Have for MVP | Low | 5 | Future Scope | Post-MVP v1.2 |
| 41 | `US-041` | `EPIC-001` | Custom Project Roles & Permission Overrides UI | Won't Have for MVP | Low | 8 | Future Scope | Post-MVP v1.2 |
