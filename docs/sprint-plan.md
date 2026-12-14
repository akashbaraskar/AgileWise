# AgileWise — Six-Sprint Release & Iteration Plan

## 1. Planning Overview

- **Release Horizon:** 12 weeks (**6 Sprints × 2 weeks per Sprint**).
- **Developer Capacity Assumption:** Solo Full-Stack MERN Developer targeting **18–22 story points per 2-week Sprint** (with Sprint 6 reserving buffer capacity for comprehensive QA, security hardening, Postman verification, and Vercel/Render/Atlas cloud deployment).
- **Allocation Rule:** Every MVP story (`US-001` through `US-036`) is assigned to **exactly one** Sprint. No 13-point stories are committed to any Sprint.

### Sprint Allocation Summary

| Sprint | Theme | Stories Assigned | Story Points |
| :---: | :--- | :--- | :---: |
| **Sprint 1** | Project Foundation, Authentication & Project Management | `US-001`, `US-002`, `US-003`, `US-004`, `US-005`, `US-006` (6 stories) | **21** |
| **Sprint 2** | Requirement Management | `US-007`, `US-008`, `US-009`, `US-010`, `US-011`, `US-012` (6 stories) | **18** |
| **Sprint 3** | AI Requirement Analysis & Generation | `US-013`, `US-014`, `US-015`, `US-016`, `US-017`, `US-018`, `US-019` (7 stories) | **21** |
| **Sprint 4** | Epic, User Story & Product Backlog Management | `US-020`, `US-021`, `US-022`, `US-023`, `US-024`, `US-025` (6 stories) | **22** |
| **Sprint 5** | Sprint Planning, Task Management & Kanban Board | `US-026`, `US-027`, `US-028`, `US-029`, `US-030`, `US-031` (6 stories) | **22** |
| **Sprint 6** | Dashboard, Traceability, Feedback, Testing, Security & Deployment | `US-032`, `US-033`, `US-034`, `US-035`, `US-036` (5 stories) + QA/Security/Deploy | **19** |
| **Total MVP** | **6 Sprints (12 Weeks)** | **36 User Stories** | **123** |

---

## 2. Detailed Sprint Plans

### Sprint 1 — Project Foundation, Authentication and Project Management
- **Sprint Number:** Sprint 1
- **Sprint Duration:** 2 Weeks (Weeks 1–2)
- **Sprint Goal:** Establish the MERN foundation (Express API, MongoDB Atlas connection, Tailwind/Vite React shell), secure JWT authentication, multi-project isolation, and extensible RBAC for all four roles.
- **Selected User Stories:** `US-001` (3), `US-002` (3), `US-003` (5), `US-004` (2), `US-005` (5), `US-006` (3)
- **Total Story Points:** 21
- **Dependencies:** Phase 0 architecture & database design; MongoDB Atlas cluster & `.env` configuration.
- **Expected Deliverables:**
  - `server/` bootstrap: `config/db.js`, `config/env.js`, `utils/AppError.js`, `utils/asyncHandler.js`, `middleware/errorHandler.js`, `GET /api/v1/health`.
  - `User`, `Project`, `ProjectMember` Mongoose models.
  - Auth endpoints (`/auth/register`, `/auth/login`, `/auth/me`, `/auth/change-password`) and `permissions.js` RBAC middlewares.
  - Project & Member management endpoints (`/projects`, `/projects/:projectId/members`).
  - `client/` bootstrap: Tailwind CSS, React Router DOM, Axios `apiClient`, `AuthContext`, `ProjectContext`, `ProtectedRoute`, `AuthLayout`, `AppLayout`, Login/Register, Profile, Projects & Member Settings pages.
- **Sprint Acceptance Criteria:**
  - Users can register, log in, update profiles, create projects, switch active projects, and invite members with specific roles.
  - Cross-project and unauthorized role requests return `403` in automated Jest/Supertest and Postman runs.

---

### Sprint 2 — Requirement Management
- **Sprint Number:** Sprint 2
- **Sprint Duration:** 2 Weeks (Weeks 3–4)
- **Sprint Goal:** Deliver centralized unstructured requirement ingestion, sequential project code generation (`KEY-REQ-N`), search/filtering, source context tagging, and lifecycle governance.
- **Selected User Stories:** `US-007` (5), `US-008` (3), `US-009` (3), `US-010` (3), `US-011` (2), `US-012` (2)
- **Total Story Points:** 18
- **Dependencies:** Sprint 1 (`US-003` RBAC, `US-005` Project isolation).
- **Expected Deliverables:**
  - `Requirement` Mongoose schema with text/compound indexes and atomic project requirement counter.
  - Requirements REST endpoints (`GET`, `POST`, `PATCH`, `DELETE`) with query pagination, search, and lifecycle status validation.
  - Requirement Submission modal/page, Requirements List with search/status/source filters, and Requirement Detail/Edit view.
- **Sprint Acceptance Criteria:**
  - Stakeholders can submit unstructured requirements (`submitted`) and see sequential `KEY-REQ-N` codes.
  - POs can search, filter, edit, transition statuses, and delete only unlinked draft requirements (`409` on linked items).

---

### Sprint 3 — AI Requirement Analysis and Generation
- **Sprint Number:** Sprint 3
- **Sprint Duration:** 2 Weeks (Weeks 5–6)
- **Sprint Goal:** Integrate the Google Gemini API strictly on the backend to classify requirements, detect ambiguities with completeness scoring, suggest MoSCoW priorities, log audit runs, and generate candidate Epics, Stories, and Acceptance Criteria previews.
- **Selected User Stories:** `US-013` (5), `US-014` (3), `US-015` (3), `US-016` (2), `US-017` (2), `US-018` (3), `US-019` (3)
- **Total Story Points:** 21
- **Dependencies:** Sprint 2 (`US-009` Requirement inspection/persistence); valid server-side `GEMINI_API_KEY`.
- **Expected Deliverables:**
  - `AiAnalysis` Mongoose model, `config/gemini.js`, `services/aiService.js` with structured JSON schema validation, rate limiting, and timeout rollback.
  - Endpoints: `POST /ai/requirements/:reqId/analyze`, `GET /ai/requirements/:reqId/runs`, and ambiguity flag resolution endpoint.
  - React **AI Analysis Panel** displaying Functional/NFR tags, MoSCoW priority suggestion, ambiguity flags + clarification resolution UI, completeness score, run history, and non-committed Epic/Story/GWT previews.
- **Sprint Acceptance Criteria:**
  - Gemini API key never appears in `client/` code or network payloads.
  - Mocked unit/integration tests verify valid output, ambiguity detection, malformed JSON rejection, and timeout recovery (`analyzing` -> `submitted`).
  - Zero documents are created in `epics` or `userstories` until explicit Sprint 4 approval.

---

### Sprint 4 — Epic, User Story and Product Backlog Management
- **Sprint Number:** Sprint 4
- **Sprint Duration:** 2 Weeks (Weeks 7–8)
- **Sprint Goal:** Enable human-in-the-loop editing and approval of AI proposals into live Epics, User Stories, and Acceptance Criteria (with automatic traceability links), plus full manual CRUD and prioritized Product Backlog management.
- **Selected User Stories:** `US-020` (5), `US-021` (3), `US-022` (3), `US-023` (3), `US-024` (5), `US-025` (3)
- **Total Story Points:** 22
- **Dependencies:** Sprint 3 (`US-018`, `US-019` AI candidate proposals).
- **Expected Deliverables:**
  - `Epic`, `UserStory`, `AcceptanceCriterion`, and initial `TraceabilityLink` models.
  - `POST /ai/runs/:runId/approve`, Epics CRUD, User Stories CRUD, Acceptance Criteria CRUD/verify, and Backlog endpoints (`GET /backlog`, `PATCH /backlog/reorder`, `POST /backlog/assign-sprint`).
  - AI Proposal Review & Inline Edit modal, Epics page with progress rollup, Story Detail Drawer with GWT checklist, and prioritized Product Backlog page with readiness badges and bulk sprint assignment.
- **Sprint Acceptance Criteria:**
  - Approving AI proposals promotes only selected items, sets `sourceType = 'ai_generated'`, links `Requirement -> Epic -> Story -> AC`, and blocks duplicate re-approval (`409`).
  - Product Backlog persists rank order, validates Fibonacci estimates, and displays story readiness status.

---

### Sprint 5 — Sprint Planning, Task Management and Kanban Board
- **Sprint Number:** Sprint 5
- **Sprint Duration:** 2 Weeks (Weeks 9–10)
- **Sprint Goal:** Deliver time-boxed Sprint Planning with capacity tracking, single-active-sprint lifecycle management, story-to-task decomposition, and an interactive five-column Kanban Board.
- **Selected User Stories:** `US-026` (3), `US-027` (5), `US-028` (5), `US-029` (3), `US-030` (3), `US-031` (3)
- **Total Story Points:** 22
- **Dependencies:** Sprint 4 (`US-024` Product Backlog, `US-025` Sprint assignment).
- **Expected Deliverables:**
  - `Sprint` and `Task` Mongoose models.
  - Sprint lifecycle endpoints (`CRUD`, `/start`, `/complete` with unfinished story rollover) and Task/Kanban endpoints (`CRUD`, `PATCH /tasks/:taskId/status`).
  - Sprint Planning workspace with committed vs. capacity indicator, Task create/assign modal, and Active Sprint Kanban Board (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`) with multi-filter bar.
- **Sprint Acceptance Criteria:**
  - System blocks starting a second concurrent active Sprint (`409`) and rolls unfinished stories back to the Product Backlog on Sprint completion.
  - Developers can create tasks (generating `UserStory -> Task` traceability links) and transition columns, while Stakeholders remain read-only (`403` on mutations).

---

### Sprint 6 — Dashboard, Feedback, Testing, Security and Deployment
- **Sprint Number:** Sprint 6
- **Sprint Duration:** 2 Weeks (Weeks 11–12)
- **Sprint Goal:** Complete the Requirement Traceability Matrix (RTM), Stakeholder Feedback workflow, and Project Overview Dashboard, then execute end-to-end automated testing, security hardening, and production cloud deployment.
- **Selected User Stories:** `US-032` (5), `US-033` (3), `US-034` (3), `US-035` (5), `US-036` (3)
- **Total Story Points:** 19 *(+ dedicated QA, Security & Deployment engineering buffer)*
- **Dependencies:** Sprint 4 (`US-020`, `US-023`) and Sprint 5 (`US-028`, `US-029`, `US-030`).
- **Expected Deliverables:**
  - `TraceabilityLink` query endpoints (`/traceability/matrix`, `/traceability/coverage`, `/traceability/links`) + RTM UI with gap alerts.
  - `Feedback` model, `/feedback` submit & PO `/triage` endpoints, and Feedback Portal UI.
  - `analyticsService` overview & Sprint/Epic progress endpoints + Role-Tailored Dashboard UI.
  - Complete Jest + Supertest backend suite, Vitest + React Testing Library frontend tests, exported Postman Collection & Environment, security review (Helmet, rate limits, sanitization, secret scan), and live deployment on **Vercel** (`client`), **Render** (`server`), and **MongoDB Atlas**.
- **Sprint Acceptance Criteria:**
  - RTM accurately traces `Requirement -> Epic -> Story -> AC -> Task` and flags uncovered requirements/stories missing criteria.
  - All automated backend/frontend tests and Postman end-to-end smoke flows pass against the deployed staging/production URLs with zero exposed secrets.
