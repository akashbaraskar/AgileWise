# AgileWise — Six-Sprint Development Roadmap

## 1. Delivery Strategy

AgileWise is executed across **Phase 0 (Architecture & Planning)** followed by **Six Incremental Sprints**. Each sprint delivers a vertical, testable slice (MongoDB models -> Express REST API + validators + RBAC -> React UI + Axios integration -> Postman & automated tests) without implementing unrelated future modules prematurely.

---

## 2. Phase & Sprint Overview

| Phase / Sprint | Theme | Core Modules Covered |
| :--- | :--- | :--- |
| **Phase 0** *(Completed)* | Architecture, SRS & Workspace Skeleton | Folder structure, SRS, System/API Architecture, Database Design, Initial Roadmap |
| **Phase 1** *(Current)* | Product Backlog & Agile Planning | Product Vision, Personas, 45 FRs, 15 NFRs, 12 Epics, 41 Stories, 123 ACs, 6-Sprint Plan, RTM |
| **Sprint 1** | Project Foundation, Auth & Project Management | Express/Vite setup, Authentication, Project Management, Member Roles & Extensible RBAC |
| **Sprint 2** | Requirement Management | Requirement Ingestion, Sequential Codes, Search/Filters, Source Tagging & Lifecycle Status |
| **Sprint 3** | AI Requirement Analysis & Generation | Google Gemini API Backend Integration, Classification, Ambiguity Detection, AI Run Audit, Draft Previews |
| **Sprint 4** | Epic, User Story & Product Backlog Management | Human-in-the-Loop Proposal Approval, Epics, User Stories, Acceptance Criteria, Product Backlog |
| **Sprint 5** | Sprint Planning, Task Management & Kanban Board | Sprint Lifecycle & Capacity Planning, Task Decomposition, Interactive 5-Column Kanban Board |
| **Sprint 6** | Dashboard, Feedback, Testing, Security & Deployment | Traceability Matrix (RTM), Stakeholder Feedback, KPI Dashboard, Automated Tests, Security & Cloud Deploy |

---

## 3. Phase Dependency Graph

```mermaid
flowchart LR
    P0["Phase 0: Architecture & Docs"] --> P1["Phase 1: Backlog & Sprint Planning"]
    P1 --> S1["Sprint 1: Foundation, Auth & Projects"]
    S1 --> S2["Sprint 2: Requirement Management"]
    S2 --> S3["Sprint 3: Gemini AI Analysis & Drafts"]
    S3 --> S4["Sprint 4: Epics, Stories, AC & Backlog"]
    S4 --> S5["Sprint 5: Sprints, Tasks & Kanban"]
    S4 --> S6["Sprint 6: RTM, Feedback, Dashboard & Deploy"]
    S5 --> S6
```

### Key Dependencies Explained
1. **Sprint 1 blocks all feature sprints:** Multi-tenant `projectId` isolation, JWT `authenticate`, and `authorize(permission)` middleware are prerequisites for every downstream API and UI route.
2. **Sprint 2 feeds Sprint 3:** Requirement ingestion (`Requirement` model & lifecycle) must be in place before Gemini analyzes raw inputs.
3. **Sprint 3 feeds Sprint 4:** Structured Gemini JSON proposals (`aianalyses`) must be validated and stored before human-in-the-loop approval promotes Epics, Stories, and Acceptance Criteria into the Product Backlog.
4. **Sprint 4 feeds Sprint 5 & Sprint 6:** Sprint Planning requires `ready` backlog User Stories, while Traceability (`EPIC-010`) builds on promoted `Requirement -> Epic -> Story -> AC` links.
5. **Sprint 5 feeds Sprint 6:** Task decomposition completes the `UserStory -> Task` traceability chain and supplies live active-Sprint execution data to the Dashboard.

---

## 4. Detailed Sprint Breakdown

*(See [sprint-plan.md](./sprint-plan.md) for exact User Story IDs, story points, and Sprint acceptance criteria.)*

### Phase 0 & Phase 1: Architecture & Agile Planning *(Complete)*
- Establish `client/`, `server/`, `docs/` folder structure.
- Author Phase 0 architecture/database docs and Phase 1 Agile planning docs (`product-vision.md` through `requirement-traceability-matrix.md`).

### Sprint 1: Project Foundation, Authentication & Project Management (`US-001`–`US-006`, 21 pts)
- **Backend (`server/`):**
  - Initialize Express app, MongoDB Atlas connection (`config/db.js`), centralized `errorHandler`, `AppError`, `asyncHandler`, and `/api/v1/health`.
  - Implement `User`, `Project`, `ProjectMember` Mongoose models.
  - Implement `bcryptjs` + JWT registration, login, `/me`, and password update.
  - Implement extensible `permissions.js`, `authenticate`, `requireProjectMember`, and `authorize(permission)` middlewares.
  - Implement Project CRUD and Member invitation/role management endpoints.
- **Frontend (`client/`):**
  - Configure Tailwind CSS, React Router DOM, Axios `apiClient`, `AuthContext`, `ProjectContext`, `ProtectedRoute`, `AuthLayout`, `AppLayout`, Login/Register, Profile, Project List & Member Settings pages.
- **Verification:** Postman collection for Auth & Projects; Jest/Supertest auth & RBAC isolation tests.

### Sprint 2: Requirement Management (`US-007`–`US-012`, 18 pts)
- **Backend (`server/`):**
  - Implement `Requirement` model with sequential project codes (`KEY-REQ-N`), text/compound indexes, and `sourceType` tags.
  - Build Requirements CRUD endpoints with pagination, search, status/type/source filtering, lifecycle status validation, and unlinked delete guard (`409`).
- **Frontend (`client/`):**
  - Build Requirement Submission modal/page, Requirements list with filters, and Requirement Detail/Edit view.
- **Verification:** Postman tests and Supertest RBAC/lifecycle validation tests.

### Sprint 3: AI Requirement Analysis & Generation (`US-013`–`US-019`, 21 pts)
- **Backend (`server/`):**
  - Implement `AiAnalysis` model, `config/gemini.js`, and `services/aiService.js` (server-side Gemini API integration, strict JSON schema validation, Functional/NFR classification, MoSCoW priority suggestion, ambiguity & completeness scoring, ambiguity flag resolution, candidate Epic/Story/GWT previews, timeout/failure rollback, rate limiting).
- **Frontend (`client/`):**
  - Build **AI Analysis Panel** displaying Functional/NFR breakdown, MoSCoW suggestion, ambiguity flags + clarification resolution UI, completeness gauge, run audit history, and non-committed Epic/Story/GWT previews.
- **Verification:** Unit/integration tests mocking Gemini SDK responses for valid, malformed, and timeout edge cases; bundle secret scan.

### Sprint 4: Epic, User Story & Product Backlog Management (`US-020`–`US-025`, 22 pts)
- **Backend (`server/`):**
  - Implement `Epic`, `UserStory`, `AcceptanceCriterion`, and initial `TraceabilityLink` models.
  - Build `POST /ai/runs/:runId/approve` service to promote selected AI drafts into live `epics`, `userstories`, `acceptancecriteria`, and `traceabilitylinks`.
  - Implement Epics CRUD (with story progress rollup), User Stories CRUD (Fibonacci validation), Acceptance Criteria CRUD/verification, and Product Backlog endpoints (`GET /backlog`, `PATCH /backlog/reorder`, `POST /backlog/assign-sprint`).
- **Frontend (`client/`):**
  - Build **AI Proposal Review & Approval** workflow (inline edit before promoting to backlog).
  - Build Epics view, Story Detail drawer (*As a / I want / So that*, points, *Given / When / Then* checklist), and prioritized **Product Backlog** page with readiness badges and bulk sprint assignment.
- **Verification:** Integration tests verifying AI approval integrity, duplicate-approval `409` guard, and backlog rank ordering.

### Sprint 5: Sprint Planning, Task Management & Kanban Board (`US-026`–`US-031`, 22 pts)
- **Backend (`server/`):**
  - Implement `Sprint` and `Task` models with single-active-sprint invariant, sequential `KEY-TSK-N` codes, and `UserStory -> Task` traceability link creation.
  - Implement Sprint lifecycle endpoints (`create`, `start`, `complete` with unfinished story rollover).
  - Implement Task CRUD and Kanban status/order update endpoints.
- **Frontend (`client/`):**
  - Build **Sprint Planning** view (Backlog vs. Sprint capacity meter with overcommitment warning).
  - Build **Active Sprint Kanban Board** (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`) with filters by assignee, story, and task type, plus Task creation/detail modal.
- **Verification:** API tests for Sprint start/complete transitions and Developer vs. Stakeholder task RBAC checks.

### Sprint 6: Dashboard, Feedback, Testing, Security & Deployment (`US-032`–`US-036`, 19 pts + QA/Deploy)
- **Backend (`server/`):**
  - Implement `traceabilityService.js` endpoints (`/traceability/matrix`, `/traceability/coverage`, `/traceability/links`).
  - Implement `Feedback` model and `/feedback` submit & PO `/triage` endpoints.
  - Implement `analyticsService.js` aggregations: overview KPIs, active Sprint progress, and Epic completion ratios.
  - Security & performance pass: Helmet headers, rate-limit tuning, MongoDB index audit, input sanitization review.
- **Frontend (`client/`):**
  - Build **Requirement Traceability Matrix (RTM)** view with orphan/gap alerts, **Stakeholder Feedback** portal & triage UI, and role-aware **Project Dashboard**.
  - Polish responsive layout, error boundaries, and Vitest + React Testing Library UI tests.
- **Deployment & Handover:**
  - Export complete Postman Collection & Environment files.
  - Deploy MongoDB Atlas production cluster, Render backend service, and Vercel frontend app; verify CORS, HTTPS, and end-to-end smoke flows.

---

## 5. Sprint Definition of Done (DoD)

A sprint is considered complete only when:
1. All planned backend endpoints validate inputs, enforce `authenticate` + `authorize`, and match the standard API envelope.
2. All frontend views handle loading, empty, permission-restricted, and error states cleanly in JavaScript (no `.ts`/`.tsx`).
3. No secrets or API keys exist in `client/` or committed `.env` files.
4. Automated unit/integration tests and Postman requests for the sprint's modules pass.
5. Documentation (`README.md` or `docs/`) is updated if any API contract changed.
