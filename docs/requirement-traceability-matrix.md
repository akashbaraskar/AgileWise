# AgileWise — Requirement Traceability Matrix (RTM)

## 1. Overview

This Requirement Traceability Matrix establishes complete forward and backward traceability across all **45 Functional Requirements (`FR-001`–`FR-045`)**, **12 Epics (`EPIC-001`–`EPIC-012`)**, **41 User Stories (`US-001`–`US-041`)**, and **123 Acceptance Criteria (`AC-001`–`AC-123`)**, plus cross-cutting Non-Functional Requirements (`NFR-001`–`NFR-015`).

---

## 2. End-to-End Functional Traceability Matrix

| Requirement ID | Requirement Name | Scope | Epic ID | User Story ID(s) | Acceptance Criteria ID(s) | Sprint |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `FR-001` | User Registration | MVP | `EPIC-001` | `US-001` | `AC-001`, `AC-002`, `AC-003` | Sprint 1 (Done) |
| `FR-002` | User Login and JWT Authentication | MVP | `EPIC-001` | `US-002` | `AC-004`, `AC-005`, `AC-006` | Sprint 1 (Done) |
| `FR-003` | Project-Scoped Role-Based Access Control (RBAC) | MVP | `EPIC-001` | `US-003` | `AC-007`, `AC-008`, `AC-009` | Sprint 1 (Done) |
| `FR-004` | User Profile & Password Management | MVP | `EPIC-001` | `US-004` | `AC-010`, `AC-011`, `AC-012` | Sprint 1 (Done) |
| `FR-005` | Create and Configure Project | MVP | `EPIC-002` | `US-005` | `AC-013`, `AC-014` | Sprint 1 (Done) |
| `FR-006` | View, Update, and Archive Projects | MVP | `EPIC-002` | `US-005` | `AC-015` | Sprint 1 (Done) |
| `FR-007` | Manage Project Members and Roles | MVP | `EPIC-002` | `US-006` | `AC-016`, `AC-017`, `AC-018` | Sprint 1 (Done) |
| `FR-008` | Submit Unstructured Stakeholder Requirement | MVP | `EPIC-003` | `US-007`, `US-012` | `AC-019`, `AC-020`, `AC-021`, `AC-034`, `AC-035` | Sprint 2 (Done) |
| `FR-009` | View, Search, and Filter Requirements | MVP | `EPIC-003` | `US-008`, `US-012` | `AC-022`, `AC-023`, `AC-024`, `AC-036` | Sprint 2 (Done) |
| `FR-010` | Edit Requirement and Manage Lifecycle Status | MVP | `EPIC-003` | `US-009`, `US-010` | `AC-025`, `AC-026`, `AC-027`, `AC-028`, `AC-029`, `AC-030` | Sprint 2 (Done) |
| `FR-011` | Archive or Delete Unapproved Requirements | MVP | `EPIC-003` | `US-011` | `AC-031`, `AC-032`, `AC-033` | Sprint 2 (Done) |
| `FR-012` | Trigger Server-Side Gemini AI Requirement Analysis | MVP | `EPIC-004` | `US-013` | `AC-037`, `AC-038`, `AC-039` | Sprint 3 (Done) |
| `FR-013` | Functional vs. Non-Functional Requirement Classification | MVP | `EPIC-004` | `US-014` | `AC-040`, `AC-042` | Sprint 3 (Done) |
| `FR-014` | AI MoSCoW Priority Suggestion | MVP | `EPIC-004` | `US-014` | `AC-041` | Sprint 3 (Done) |
| `FR-015` | AI Analysis Run Audit History & Error Recovery | MVP | `EPIC-004` | `US-017` | `AC-049`, `AC-050`, `AC-051` | Sprint 3 (Done) |
| `FR-016` | AI-Assisted Candidate Epic Generation | MVP | `EPIC-005` | `US-018` | `AC-052`, `AC-053` | Sprint 3 |
| `FR-017` | Manual Epic Creation, Editing, and Progress Rollup | MVP | `EPIC-005` | `US-021` | `AC-061`, `AC-062`, `AC-063` | Sprint 4 |
| `FR-018` | AI-Assisted User Story Generation | MVP | `EPIC-005` | `US-018` | `AC-052`, `AC-053`, `AC-054` | Sprint 3 |
| `FR-019` | Human-in-the-Loop AI Proposal Review and Approval | MVP | `EPIC-005` | `US-020` | `AC-058`, `AC-059`, `AC-060` | Sprint 4 |
| `FR-020` | Manual User Story CRUD and Estimation | MVP | `EPIC-005` | `US-022` | `AC-064`, `AC-065`, `AC-066` | Sprint 4 |
| `FR-021` | AI-Assisted Acceptance Criteria Generation | MVP | `EPIC-006` | `US-019` | `AC-055`, `AC-056`, `AC-057` | Sprint 3 |
| `FR-022` | Acceptance Criteria Management & Verification | MVP | `EPIC-006` | `US-023` | `AC-067`, `AC-068`, `AC-069` | Sprint 4 |
| `FR-023` | AI Ambiguity, Contradiction & Completeness Analysis | MVP | `EPIC-004` | `US-015` | `AC-043`, `AC-044`, `AC-045` | Sprint 3 (Done) |
| `FR-024` | Ambiguity Clarification & Resolution Tracking | MVP | `EPIC-004` | `US-016` | `AC-046`, `AC-047`, `AC-048` | Sprint 3 (Done) |
| `FR-025` | Prioritized Product Backlog View and Filtering | MVP | `EPIC-007` | `US-024` | `AC-070`, `AC-071` | Sprint 4 |
| `FR-026` | Reorder Backlog Priority Rank | MVP | `EPIC-007` | `US-024` | `AC-072` | Sprint 4 |
| `FR-027` | Bulk Assign Stories to Sprint | MVP | `EPIC-007` | `US-025` | `AC-073`, `AC-074`, `AC-075` | Sprint 4 |
| `FR-028` | Create and Configure Time-Boxed Sprints | MVP | `EPIC-008` | `US-026` | `AC-076`, `AC-077`, `AC-078` | Sprint 5 |
| `FR-029` | Sprint Capacity Planning & Scope Assignment | MVP | `EPIC-008` | `US-027` | `AC-079`, `AC-080`, `AC-081` | Sprint 5 |
| `FR-030` | Start and Complete Sprint Lifecycle | MVP | `EPIC-008` | `US-028` | `AC-082`, `AC-083`, `AC-084` | Sprint 5 |
| `FR-031` | Decompose Sprint Stories into Tasks | MVP | `EPIC-009` | `US-029` | `AC-085`, `AC-087` | Sprint 5 |
| `FR-032` | Update Task Details, Assignee, and Hours | MVP | `EPIC-009` | `US-029` | `AC-086`, `AC-087` | Sprint 5 |
| `FR-033` | Active Sprint Kanban Board Visualization | MVP | `EPIC-009` | `US-030` | `AC-088`, `AC-089`, `AC-090` | Sprint 5 |
| `FR-034` | Task Status Transition and Board Filtering | MVP | `EPIC-009` | `US-031` | `AC-091`, `AC-092`, `AC-093` | Sprint 5 |
| `FR-035` | Automated Traceability Link Creation | MVP | `EPIC-010` | `US-020`, `US-029`, `US-032` | `AC-058`, `AC-085`, `AC-094` | Sprints 4–6 |
| `FR-036` | Requirement Traceability Matrix (RTM) & Gap Detection | MVP | `EPIC-010` | `US-032` | `AC-094`, `AC-095`, `AC-096` | Sprint 6 |
| `FR-037` | Downstream Impact Flagging on Requirement Revision | Future | `EPIC-010` | `US-037` | `AC-109`, `AC-110`, `AC-111` | Post-MVP |
| `FR-038` | Submit Stakeholder Feedback | MVP | `EPIC-011` | `US-033` | `AC-097`, `AC-098`, `AC-099` | Sprint 6 |
| `FR-039` | Triage and Resolve Stakeholder Feedback | MVP | `EPIC-011` | `US-034` | `AC-100`, `AC-101`, `AC-102` | Sprint 6 |
| `FR-040` | Convert Accepted Feedback into Requirement or Story | Future | `EPIC-011` | `US-038` | `AC-112`, `AC-113`, `AC-114` | Post-MVP |
| `FR-041` | Project Overview KPI Dashboard | MVP | `EPIC-012` | `US-035` | `AC-103`, `AC-104`, `AC-105` | Sprint 6 |
| `FR-042` | Sprint Progress & Epic Completion Tracking | MVP | `EPIC-012` | `US-036` | `AC-106`, `AC-107`, `AC-108` | Sprint 6 |
| `FR-043` | Multi-Sprint Velocity & Burndown Trend Charts | Future | `EPIC-012` | `US-039` | `AC-115`, `AC-116`, `AC-117` | Post-MVP |
| `FR-044` | Export Requirements & RTM Report (CSV/PDF) | Future | `EPIC-012` | `US-040` | `AC-118`, `AC-119`, `AC-120` | Post-MVP |
| `FR-045` | Custom Project Roles & Permission Override UI | Future | `EPIC-001` | `US-041` | `AC-121`, `AC-122`, `AC-123` | Post-MVP |

---

## 3. Cross-Cutting Non-Functional Traceability

| NFR ID(s) | Quality Concern | Enforced In | Verification Gate |
| :--- | :--- | :--- | :--- |
| `NFR-001`, `NFR-002`, `NFR-012` | API latency, LCP performance, MongoDB indexing & stateless scaling | All Sprints (S1–S6) | Postman timings, Mongoose index audit, Sprint 6 perf pass |
| `NFR-003`, `NFR-004`, `NFR-005`, `NFR-006` | `bcryptjs`, JWT, multi-tenant isolation, `GEMINI_API_KEY` isolation, validation | Sprint 1 + All Sprints | Jest/Supertest RBAC & injection tests, bundle scan |
| `NFR-007`, `NFR-008`, `NFR-010` | Gemini JSON schema validation, human-in-the-loop gate, timeout recovery | Sprint 3 & Sprint 4 | Mocked Gemini valid/malformed/timeout test suite |
| `NFR-009`, `NFR-011` | Centralized error envelope, unique codes, consistent multi-doc state | Sprint 1 + All Sprints | Supertest envelope & conflict assertions |
| `NFR-013`, `NFR-014`, `NFR-015` | Responsive UI, pure JavaScript (no TS/TSX), ESLint & automated test coverage | All Sprints + Sprint 6 | ESLint, Jest, Vitest/RTL, Postman collection |

---

## 4. Coverage Audit & Gap Analysis

- **Total Functional Requirements:** 45
- **MVP Functional Requirements:** 40 -> **40 / 40 (100% mapped)** to MVP User Stories (`US-001`–`US-036`) and Acceptance Criteria (`AC-001`–`AC-108`).
- **Uncovered MVP Requirements:** **0**
- **Intentionally Deferred (Future Scope):** 5 (`FR-037`, `FR-040`, `FR-043`, `FR-044`, `FR-045`) mapped to `US-037`–`US-041` (`AC-109`–`AC-123`) in the unscheduled Future Scope backlog.
- **Note on `FR-035` (Automated Traceability Link Creation):** Executed incrementally as data is generated—`US-020` (Sprint 4, AI approval -> `Requirement/Epic/Story/AC` links), `US-029` (Sprint 5, Task creation -> `UserStory/Task` links), and `US-032` (Sprint 6, RTM & manual link verification).

---

## 5. Extended Phases 7–11 Implementation Status

Following completion of the core Sprints 1–6 traceability matrix above, AgileWise was extended through Phases 7–11 and verified via `npm test` (`server`, 45/45 tests across 9 suites) and `npm run lint; npm test; npm run build` (`client`, 4/4 Vitest component tests + ESLint + Vite production build):

- **Phase 7 (`Product Backlog & Prioritization`):** Implemented MoSCoW prioritization, story points, dependency mapping, MVP scope, and AI backlog ordering (`BacklogItem` + `ProductBacklogStagePage`).
- **Phase 8 (`Sprint Planning & Task Allocation`):** Implemented AI sprint roadmap, role-based task generation, team capacity balancing, and persistent `Sprint`/`Task` creation (`SprintPlanningStagePage`).
- **Phase 9 (`Kanban Board & Progress Tracking`):** Implemented 5-column Kanban (`Backlog`, `To Do`, `In Progress`, `In Review`, `Done`), AC verification & QA signoff, blocker tracking, AI sprint analysis/reallocation, and formal sprint completion/review (`KanbanBoardPage`, `TaskDetailPanel`).
- **Phase 10 (`AI Dashboard & Project Analytics`):** Implemented live KPI aggregation, Recharts visualizations (Burndown, Burnup, Velocity, CFD, Workload, Priority/Status), AI executive analytics/delivery predictions, `ProjectRisk`, `StakeholderFeedback`, and CSV/Markdown `ProjectReport` export (`ProjectAnalyticsPage`).
- **Phase 11 (`Testing, Security, Performance & Deployment Readiness`):** Fixed Zod middleware validation + NoSQL operator stripping, removed exposed secrets from `server/.env.example` (rotation documented), implemented route-based `React.lazy` code splitting + `manualChunks`, added E2E/security/performance tests, Render/Vercel/GitHub Actions configs (`render.yaml`, `client/vercel.json`, `.github/workflows/ci.yml`), and full documentation.
