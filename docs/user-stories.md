# AgileWise — User Stories

## 1. Overview & Estimation Conventions

This document defines **41 User Stories** (`US-001` through `US-041`) decomposed from `EPIC-001` through `EPIC-012`:
- **MVP Scope:** `US-001` through `US-036` (36 stories, **123 total story points** across 6 two-week Sprints).
- **Future Scope:** `US-037` through `US-041` (5 unscheduled backlog stories, **26 story points**).
- **Estimation Scale:** Fibonacci (`1, 2, 3, 5, 8, 13`) reflecting relative complexity, implementation effort, testing effort, and technical uncertainty. Stories sized > 8 points are avoided in Sprint commitments.

---

## 2. MVP User Stories (`US-001` to `US-036`)

### `EPIC-001` — User Authentication and Authorization

#### `US-001` — User Registration
- **Epic ID:** `EPIC-001` | **Related Requirements:** `FR-001`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 1)
- **Dependencies:** None
- **User Story:**
  As a new user,
  I want to register using my name, email, and password,
  So that I can securely create an AgileWise account.
- **Acceptance Criteria:** `AC-001`, `AC-002`, `AC-003` (Valid registration hashes password with `bcryptjs` and issues JWT; duplicate email rejected; invalid password/email formats rejected).
- **Definition of Done:** Express register endpoint + validator + `User` model + React Register page + Jest/Supertest & Postman verification complete.

#### `US-002` — User Login and JWT Session
- **Epic ID:** `EPIC-001` | **Related Requirements:** `FR-002`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 1)
- **Dependencies:** `US-001`
- **User Story:**
  As a registered user,
  I want to log in with my email and password,
  So that I receive an authenticated session to access my projects.
- **Acceptance Criteria:** `AC-004`, `AC-005`, `AC-006` (Valid login returns JWT and updates `lastLoginAt`; wrong password/unknown email returns generic 401; Axios interceptor attaches Bearer token and handles 401).
- **Definition of Done:** Login endpoint + `AuthContext` + Axios interceptor + Login UI + automated auth tests passing.

#### `US-003` — Project-Scoped RBAC Enforcement
- **Epic ID:** `EPIC-001` | **Related Requirements:** `FR-003`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 1)
- **Dependencies:** `US-002`, `US-005`
- **User Story:**
  As a Project Owner,
  I want role-based permissions enforced on every API endpoint and UI route,
  So that users can only perform actions permitted for their project role.
- **Acceptance Criteria:** `AC-007`, `AC-008`, `AC-009` (Unauthenticated requests return 401; cross-project or unauthorized role actions return 403; React `ProtectedRoute`/`PermissionGuard` adapts UI to role).
- **Definition of Done:** `permissions.js` registry, `authenticate`, `requireProjectMember`, `authorize(permission)` middlewares, frontend guards, and multi-role Supertest tests passing.

#### `US-004` — User Profile View & Password Update
- **Epic ID:** `EPIC-001` | **Related Requirements:** `FR-004`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 2 | **Classification:** MVP (Sprint 1)
- **Dependencies:** `US-002`
- **User Story:**
  As an authenticated user,
  I want to view and update my profile details and change my password,
  So that I can keep my account information and credentials current.
- **Acceptance Criteria:** `AC-010`, `AC-011`, `AC-012` (`GET /auth/me` returns profile without `passwordHash`; profile name update persists; password change validates current password before updating hash).
- **Definition of Done:** Profile/password endpoints + Profile UI page + Supertest negative/positive tests passing.

---

### `EPIC-002` — Project Management

#### `US-005` — Create, List, Update & Archive Projects
- **Epic ID:** `EPIC-002` | **Related Requirements:** `FR-005`, `FR-006`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 1)
- **Dependencies:** `US-002`
- **User Story:**
  As a Project Owner,
  I want to create, list, update, and archive software projects with unique project keys,
  So that each product initiative has an isolated workspace.
- **Acceptance Criteria:** `AC-013`, `AC-014`, `AC-015` (Project creation auto-creates creator's `project_owner` membership; duplicate project key returns 409; project list returns only user's projects and supports active project switching).
- **Definition of Done:** `Project` & `ProjectMember` models + Project CRUD API + Project Switcher & Settings UI + integration tests passing.

#### `US-006` — Invite Project Members & Manage Roles
- **Epic ID:** `EPIC-002` | **Related Requirements:** `FR-007`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 1)
- **Dependencies:** `US-003`, `US-005`
- **User Story:**
  As a Project Owner,
  I want to invite registered users to my project and assign or remove their roles,
  So that Product Owners, Developers, and Stakeholders can collaborate safely.
- **Acceptance Criteria:** `AC-016`, `AC-017`, `AC-018` (Valid email invite adds member with role; non-existent user or duplicate member returns 404/409; system blocks removing the last `project_owner`).
- **Definition of Done:** Member CRUD endpoints + Member Management table UI + boundary tests passing.

---

### `EPIC-003` — Requirement Management

#### `US-007` — Submit Unstructured Stakeholder Requirement
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-008`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-005`, `US-003`
- **User Story:**
  As a Stakeholder,
  I want to submit unstructured requirement text with a title and source type,
  So that my business needs are captured centrally without needing Agile formatting.
- **Acceptance Criteria:** `AC-019`, `AC-020`, `AC-021` (Submission creates `submitted` requirement with sequential `KEY-REQ-N` code; empty title/rawText rejected with 400; Stakeholder sees immediate confirmation).
- **Definition of Done:** `Requirement` model + sequential project counter + `POST /requirements` endpoint + Requirement Submission form + tests passing.

#### `US-008` — View, Search & Filter Project Requirements
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-009`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-007`
- **User Story:**
  As a Product Owner,
  I want to view, search, and filter project requirements by status, type, and priority,
  So that I can quickly locate incoming or pending requirements.
- **Acceptance Criteria:** `AC-022`, `AC-023`, `AC-024` (Paginated project-scoped list returns matching items; text search + multi-filter queries return accurate subsets; empty search displays clean empty state).
- **Definition of Done:** `GET /requirements` with pagination/search/filter + Requirements table/list UI + integration tests passing.

#### `US-009` — Inspect & Edit Requirement Details
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-010`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-007`
- **User Story:**
  As a Product Owner,
  I want to inspect full requirement details and edit the title or raw description when needed,
  So that requirement records stay accurate before AI analysis.
- **Acceptance Criteria:** `AC-025`, `AC-026`, `AC-027` (Detail view renders full rawText, metadata, and author; PO/Project Owner edit saves updates; Stakeholder cannot edit another user's or analyzed requirement).
- **Definition of Done:** `GET /requirements/:reqId` & `PATCH /requirements/:reqId` + Requirement Detail page/drawer + permission tests passing.

#### `US-010` — Manage Requirement Lifecycle Status
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-010`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-009`
- **User Story:**
  As a Product Owner,
  I want to update a requirement's lifecycle status (`submitted`, `clarification_needed`, `approved`, `rejected`, `implemented`),
  So that stakeholders and team members know where each requirement stands.
- **Acceptance Criteria:** `AC-028`, `AC-029`, `AC-030` (Authorized status transitions persist with `reviewedBy`; invalid enum status returns 400; Stakeholders/Developers receive 403 when attempting status approvals).
- **Definition of Done:** Status transition validation in `requirementService` + status badge & selector UI + RBAC tests passing.

#### `US-011` — Archive or Delete Unapproved Requirements
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-011`
- **Priority:** Low (**MoSCoW:** Should Have) | **Story Points:** 2 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-009`
- **User Story:**
  As a Product Owner,
  I want to delete duplicate or invalid unapproved requirements that have no linked Epics or Stories,
  So that the requirement repository remains clean without breaking traceability.
- **Acceptance Criteria:** `AC-031`, `AC-032`, `AC-033` (Unlinked `submitted`/`rejected` requirement deletes cleanly after confirmation; deleting a requirement with linked Epics/Stories is blocked with 409; unauthorized roles get 403).
- **Definition of Done:** `DELETE /requirements/:reqId` guard + confirmation modal UI + conflict tests passing.

#### `US-012` — Requirement Source Context & Metadata Tagging
- **Epic ID:** `EPIC-003` | **Related Requirements:** `FR-008`, `FR-009`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 2 | **Classification:** MVP (Sprint 2)
- **Dependencies:** `US-007`
- **User Story:**
  As a Business Analyst,
  I want to tag requirements with their elicitation source (`meeting_notes`, `email`, `interview`, `document`) and view author timestamps,
  So that I preserve elicitation context for future audits.
- **Acceptance Criteria:** `AC-034`, `AC-035`, `AC-036` (Source type enum persists and displays on cards/details; invalid sourceType rejected; filtering by sourceType returns matching items).
- **Definition of Done:** Validator enum checks + source badge UI + filter support tested.

---

### `EPIC-004` — AI Requirement Analysis

#### `US-013` — Trigger Server-Side Gemini AI Analysis
- **Epic ID:** `EPIC-004` | **Related Requirements:** `FR-012`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-009`
- **User Story:**
  As a Product Owner,
  I want to trigger AI analysis on a submitted requirement via the backend Gemini integration,
  So that unstructured text is automatically structured without exposing API secrets.
- **Acceptance Criteria:** `AC-037`, `AC-038`, `AC-039` (Backend invokes Gemini using `GEMINI_API_KEY` and validates JSON response; client bundle never contains API key; Developers/Stakeholders get 403).
- **Definition of Done:** `config/gemini.js` + `aiService.js` JSON schema parser + `POST /ai/requirements/:reqId/analyze` + Analyze button & loading state UI + mocked Gemini tests passing.

#### `US-014` — View Functional/NFR Classification & Priority Suggestion
- **Epic ID:** `EPIC-004` | **Related Requirements:** `FR-013`, `FR-014`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-013`
- **User Story:**
  As a Business Analyst,
  I want to view the AI's Functional vs. Non-Functional classification, NFR categories, and suggested MoSCoW priority with rationale,
  So that hidden quality attributes and priority justifications are surfaced immediately.
- **Acceptance Criteria:** `AC-040`, `AC-041`, `AC-042` (Analysis panel displays `functional`/`non_functional`/`mixed`, NFR tags, and extracted statements; displays MoSCoW priority and rationale; PO can override suggested priority).
- **Definition of Done:** AI Classification & Priority UI cards + schema validation for enum values + unit tests passing.

#### `US-015` — Detect Ambiguities, Gaps & Completeness Score
- **Epic ID:** `EPIC-004` | **Related Requirements:** `FR-023`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-013`
- **User Story:**
  As a Business Analyst,
  I want the AI to detect ambiguities, contradictions, and missing details along with a completeness score,
  So that incomplete requirements are caught before entering the Sprint.
- **Acceptance Criteria:** `AC-043`, `AC-044`, `AC-045` (Ambiguity flags render with severity, excerpt, and clarification question; completeness score `0–100` displays visually; high-severity ambiguity automatically sets status to `clarification_needed`).
- **Definition of Done:** Ambiguity detector prompt schema + `ambiguityFlags` persistence + UI Ambiguity List & Completeness Gauge + mocked ambiguity tests passing.

#### `US-016` — Track and Resolve Ambiguity Clarification Questions
- **Epic ID:** `EPIC-004` | **Related Requirements:** `FR-024`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 2 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-015`
- **User Story:**
  As a Product Owner,
  I want to record clarification answers and mark individual ambiguity flags as resolved,
  So that clarified requirements can cleanly proceed to approval.
- **Acceptance Criteria:** `AC-046`, `AC-047`, `AC-048` (Resolution note and `resolved = true` persist per flag; resolving all high-severity flags updates unresolved count to 0; empty resolution note rejected when resolving).
- **Definition of Done:** Ambiguity resolution endpoint + inline resolution UI + validation tests passing.

#### `US-017` — AI Run Audit History & Graceful Error Recovery
- **Epic ID:** `EPIC-004` | **Related Requirements:** `FR-015`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 2 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-013`
- **User Story:**
  As a Product Owner,
  I want every AI analysis run logged with model metadata and clean failure recovery,
  So that requirements never get stuck in `analyzing` if the AI service fails or times out.
- **Acceptance Criteria:** `AC-049`, `AC-050`, `AC-051` (Successful run stores `aianalyses` audit record with latency and modelName; Gemini timeout/malformed JSON records `failed` run and reverts requirement status to `submitted`; `GET /runs` lists historical runs).
- **Definition of Done:** `AiAnalysis` model + failure rollback logic + AI Run History drawer + mocked failure/timeout tests passing.

---

### `EPIC-005` & `EPIC-006` — AI Generation (Sprint 3) & Manual/Backlog Governance (Sprint 4)

#### `US-018` — AI Candidate Epic & User Story Generation Preview
- **Epic ID:** `EPIC-005` | **Related Requirements:** `FR-016`, `FR-018`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-013`
- **User Story:**
  As a Product Owner,
  I want the AI analysis to generate structured candidate Epics and *As a / I want / So that* User Stories with suggested story points,
  So that I can review draft decompositions before adding anything to the backlog.
- **Acceptance Criteria:** `AC-052`, `AC-053`, `AC-054` (AI output returns structured candidate Epics and Stories with valid Fibonacci points; proposals render in preview panel; `epics` and `userstories` collections remain untouched prior to approval).
- **Definition of Done:** Gemini prompt/schema extension for Epics & Stories + AI Proposal Preview UI + non-mutation integration test passing.

#### `US-019` — AI Candidate Acceptance Criteria Generation Preview
- **Epic ID:** `EPIC-006` | **Related Requirements:** `FR-021`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 3)
- **Dependencies:** `US-018`
- **User Story:**
  As a Business Analyst,
  I want every AI-proposed User Story to include structured *Given / When / Then* Acceptance Criteria,
  So that generated stories are immediately testable and verifiable.
- **Acceptance Criteria:** `AC-055`, `AC-056`, `AC-057` (Each candidate story includes >= 1 GWT criterion; malformed criteria without `given`/`when`/`then` fail schema validation; criteria display clearly beneath each draft story).
- **Definition of Done:** GWT schema enforcement in `aiService.js` + Acceptance Criteria preview UI + unit tests passing.

#### `US-020` — Review, Edit & Approve AI Proposals into Product Backlog
- **Epic ID:** `EPIC-005` | **Related Requirements:** `FR-019`, `FR-035`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-018`, `US-019`
- **User Story:**
  As a Product Owner,
  I want to edit, select, and approve AI-generated Epics, User Stories, and Acceptance Criteria into the live Product Backlog,
  So that only human-vetted artifacts enter engineering execution.
- **Acceptance Criteria:** `AC-058`, `AC-059`, `AC-060` (Approving selected items creates `epics`, `userstories` with `sourceType='ai_generated'`, `acceptancecriteria`, and `traceabilitylinks`; deselected items are excluded; re-approving an already approved run is blocked with 409).
- **Definition of Done:** `POST /ai/runs/:runId/approve` service + Proposal Review/Edit modal + atomic/consistent creation + integration tests passing.

#### `US-021` — Manual Epic Creation, Editing & Story Rollup
- **Epic ID:** `EPIC-005` | **Related Requirements:** `FR-017`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-005`
- **User Story:**
  As a Product Owner,
  I want to manually create, edit, and view Epics with aggregated child story progress,
  So that I can organize large initiatives even without AI generation.
- **Acceptance Criteria:** `AC-061`, `AC-062`, `AC-063` (Manual Epic receives sequential `KEY-EP-N` code; Epic detail shows linked stories and `done/total` completion percentage; archiving/deleting an Epic with active stories is guarded).
- **Definition of Done:** `Epic` model + Epics CRUD API + Epics list & detail UI + integration tests passing.

#### `US-022` — Manual User Story Creation, Editing & Estimation
- **Epic ID:** `EPIC-005` | **Related Requirements:** `FR-020`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-021`
- **User Story:**
  As a Product Owner,
  I want to manually create, edit, and estimate User Stories in *As a / I want / So that* format,
  So that I can refine backlog items and add technical or manual stories directly.
- **Acceptance Criteria:** `AC-064`, `AC-065`, `AC-066` (Story receives `KEY-US-N` and `sourceType='manual'`; non-Fibonacci story point values rejected with 400; editing story fields persists cleanly).
- **Definition of Done:** `UserStory` model + Story CRUD API + Story create/edit drawer + validation tests passing.

#### `US-023` — Manage & Verify Story Acceptance Criteria
- **Epic ID:** `EPIC-006` | **Related Requirements:** `FR-022`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-022`
- **User Story:**
  As a Developer,
  I want to view, add, edit, and verify Acceptance Criteria (`pending`, `met`, `failed`) on a User Story,
  So that I can confirm all expected behaviors before marking a story complete.
- **Acceptance Criteria:** `AC-067`, `AC-068`, `AC-069` (PO can add/edit/reorder/delete criteria; Developer/PO marking criterion `met`/`failed` records `verifiedBy` and `verifiedAt`; Stakeholder receives 403 on mutations).
- **Definition of Done:** `AcceptanceCriterion` model + Criteria CRUD/verify API + Story Drawer Criteria checklist UI + tests passing.

---

### `EPIC-007` — Product Backlog Management

#### `US-024` — View, Filter & Reorder Prioritized Product Backlog
- **Epic ID:** `EPIC-007` | **Related Requirements:** `FR-025`, `FR-026`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-022`, `US-023`
- **User Story:**
  As a Product Owner,
  I want to view unscheduled User Stories sorted by priority rank, filter them by Epic/priority/readiness, and reorder the backlog,
  So that the highest-value, Sprint-ready items always sit at the top.
- **Acceptance Criteria:** `AC-070`, `AC-071`, `AC-072` (Backlog lists only stories with `sprintId = null` ordered by `backlogOrder`; displays readiness badge when >= 1 criterion exists and no unresolved ambiguity blocks it; PO reorder persists across reloads while Dev/Stakeholder get 403).
- **Definition of Done:** `GET /backlog` + `PATCH /backlog/reorder` + Product Backlog page with filters, readiness indicators & reorder controls + tests passing.

#### `US-025` — Bulk Assign Ready Backlog Stories to a Sprint
- **Epic ID:** `EPIC-007` | **Related Requirements:** `FR-027`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 4)
- **Dependencies:** `US-024`
- **User Story:**
  As a Product Owner,
  I want to select multiple ready stories from the Product Backlog and assign them to a planned Sprint in one action,
  So that Sprint preparation is fast and organized.
- **Acceptance Criteria:** `AC-073`, `AC-074`, `AC-075` (Bulk assignment sets `sprintId` and updates status to `in_sprint`; assigning to a `completed`/`cancelled` sprint returns 400; empty selection is rejected).
- **Definition of Done:** `POST /backlog/assign-sprint` endpoint + multi-select action bar on Backlog UI + integration tests passing.

---

### `EPIC-008` — Sprint Planning

#### `US-026` — Create and Configure Time-Boxed Sprints
- **Epic ID:** `EPIC-008` | **Related Requirements:** `FR-028`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-005`
- **User Story:**
  As a Product Owner,
  I want to create and configure Sprints with a name, sprint goal, start/end dates, and planned point capacity,
  So that the team works within clear, time-boxed iteration boundaries.
- **Acceptance Criteria:** `AC-076`, `AC-077`, `AC-078` (Valid Sprint saves with `status='planned'`; `endDate <= startDate` or negative capacity rejected with 400; Developers/Stakeholders receive 403).
- **Definition of Done:** `Sprint` model + Sprint create/list/edit API + Sprint modal UI + validation tests passing.

#### `US-027` — Plan Sprint Scope with Live Capacity Tracking
- **Epic ID:** `EPIC-008` | **Related Requirements:** `FR-029`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-024`, `US-026`
- **User Story:**
  As a Product Owner,
  I want to add or remove stories in a planned Sprint while viewing committed points against Sprint capacity,
  So that the team avoids overcommitting during Sprint Planning.
- **Acceptance Criteria:** `AC-079`, `AC-080`, `AC-081` (Adding/removing story updates committed point total immediately; exceeding `capacityPoints` displays an overcommitment warning; removing story returns it to Product Backlog with `sprintId = null`).
- **Definition of Done:** Sprint Planning dual-pane UI + capacity progress meter + story assignment API tests passing.

#### `US-028` — Start and Complete Sprint with Unfinished Story Rollover
- **Epic ID:** `EPIC-008` | **Related Requirements:** `FR-030`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-027`
- **User Story:**
  As a Product Owner,
  I want to start a planned Sprint and complete an active Sprint with automatic rollover of unfinished stories,
  So that velocity is recorded accurately and incomplete work returns to the Product Backlog.
- **Acceptance Criteria:** `AC-082`, `AC-083`, `AC-084` (Starting Sprint records `committedPoints` and sets `active`; starting a second concurrent active Sprint returns 409; completing Sprint records `completedPoints` and resets non-`done` stories to `sprintId = null`).
- **Definition of Done:** `POST /sprints/:id/start` & `POST /sprints/:id/complete` + Sprint summary modal + lifecycle integration tests passing.

---

### `EPIC-009` — Task and Kanban Management

#### `US-029` — Decompose Sprint Stories into Tasks & Assign Owners
- **Epic ID:** `EPIC-009` | **Related Requirements:** `FR-031`, `FR-032`, `FR-035`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-027`
- **User Story:**
  As a Developer,
  I want to break Sprint User Stories into technical tasks with types, hour estimates, and team assignees,
  So that daily implementation work is clearly owned and traceable.
- **Acceptance Criteria:** `AC-085`, `AC-086`, `AC-087` (Task creation generates `KEY-TSK-N` and creates `UserStory -> Task` traceability link; assigning a non-member user returns 400; negative estimated hours rejected).
- **Definition of Done:** `Task` model + Task CRUD API + Task create/edit modal + integration tests passing.

#### `US-030` — View Active Sprint Kanban Board
- **Epic ID:** `EPIC-009` | **Related Requirements:** `FR-033`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-028`, `US-029`
- **User Story:**
  As a Developer,
  I want to view all tasks of the active Sprint organized across `To Do`, `In Progress`, `In Review`, `Blocked`, and `Done` columns,
  So that the whole team shares an instant visual picture of Sprint execution.
- **Acceptance Criteria:** `AC-088`, `AC-089`, `AC-090` (Kanban board renders all 5 columns with task code, story tag, assignee, and hours; displays empty state if no Sprint is active; column counts match task totals).
- **Definition of Done:** `KanbanBoard` & `KanbanColumn` components + active sprint task fetch + RTL UI tests passing.

#### `US-031` — Transition Task Status & Filter Kanban Board
- **Epic ID:** `EPIC-009` | **Related Requirements:** `FR-034`
- **Priority:** High (**MoSCoW:** Must Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 5)
- **Dependencies:** `US-030`
- **User Story:**
  As a Developer,
  I want to move tasks between Kanban workflow statuses and filter the board by assignee, story, or task type,
  So that I can update my progress quickly and focus on relevant work.
- **Acceptance Criteria:** `AC-091`, `AC-092`, `AC-093` (`PATCH /tasks/:taskId/status` persists new status and `boardOrder`; filtering by assignee/story/type updates visible cards; Stakeholders get 403 when attempting status changes).
- **Definition of Done:** Task status endpoint + Kanban column transition controls + filter bar + RBAC & UI tests passing.

---

### `EPIC-010` — Requirement Traceability

#### `US-032` — Requirement Traceability Matrix (RTM) & Coverage Gap Detection
- **Epic ID:** `EPIC-010` | **Related Requirements:** `FR-035`, `FR-036`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 6)
- **Dependencies:** `US-020`, `US-023`, `US-029`
- **User Story:**
  As a Business Analyst,
  I want to view an end-to-end Requirement Traceability Matrix showing linked Epics, Stories, Acceptance Criteria, and Tasks alongside coverage gaps,
  So that I can verify 100% requirement coverage and spot orphaned or untestable items.
- **Acceptance Criteria:** `AC-094`, `AC-095`, `AC-096` (RTM renders full `Requirement -> Epic -> Story -> AC -> Task` chains; coverage report flags uncovered requirements and stories without Acceptance Criteria; manual traceability link creation validates target existence).
- **Definition of Done:** `TraceabilityLink` model + `traceabilityService` (`/matrix`, `/coverage`, `/links`) + RTM UI table & gap alerts + integration tests passing.

---

### `EPIC-011` — Stakeholder Feedback

#### `US-033` — Submit Stakeholder Feedback on Project Artifacts
- **Epic ID:** `EPIC-011` | **Related Requirements:** `FR-038`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 6)
- **Dependencies:** `US-005`, `US-007`
- **User Story:**
  As a Stakeholder,
  I want to submit categorized feedback (`approval`, `change_request`, `clarification`, `concern`, `praise`) linked to a Requirement, Epic, Story, or Sprint,
  So that my review comments are recorded directly against the relevant deliverable.
- **Acceptance Criteria:** `AC-097`, `AC-098`, `AC-099` (Valid feedback creates `open` record linked to target artifact; invalid `targetId` or empty comment returns 400; Feedback list displays author, category, and target badge).
- **Definition of Done:** `Feedback` model + `POST/GET /feedback` endpoints + Feedback submission form & list UI + integration tests passing.

#### `US-034` — Triage and Resolve Stakeholder Feedback
- **Epic ID:** `EPIC-011` | **Related Requirements:** `FR-039`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 6)
- **Dependencies:** `US-033`
- **User Story:**
  As a Product Owner,
  I want to triage stakeholder feedback (`under_review`, `accepted`, `declined`, `resolved`) and add a resolution note,
  So that stakeholders receive transparent responses to every review item.
- **Acceptance Criteria:** `AC-100`, `AC-101`, `AC-102` (PO triage updates status, `triagedBy`, and `resolutionNote`; declining/resolving without resolution note returns 400; Developers and Stakeholders get 403 on triage endpoint).
- **Definition of Done:** `PATCH /feedback/:id/triage` endpoint + PO Triage modal UI + RBAC tests passing.

---

### `EPIC-012` — Dashboard and Analytics

#### `US-035` — Role-Tailored Project Overview KPI Dashboard
- **Epic ID:** `EPIC-012` | **Related Requirements:** `FR-041`
- **Priority:** Medium (**MoSCoW:** Must Have) | **Story Points:** 5 | **Classification:** MVP (Sprint 6)
- **Dependencies:** `US-008`, `US-024`, `US-028`, `US-030`, `US-033`
- **User Story:**
  As a Project Owner,
  I want to view a project overview dashboard displaying live KPIs for requirements, ambiguities, backlog readiness, active sprint tasks, and open feedback,
  So that I can assess project health at a glance.
- **Acceptance Criteria:** `AC-103`, `AC-104`, `AC-105` (Overview endpoint returns accurate counts across collections for active project; empty project displays zero-state KPIs without errors; Stakeholder sees summary KPIs cleanly).
- **Definition of Done:** `analyticsService.getOverview` + Dashboard KPI Grid UI + aggregation unit/integration tests passing.

#### `US-036` — Active Sprint Progress & Epic Completion Tracking
- **Epic ID:** `EPIC-012` | **Related Requirements:** `FR-042`
- **Priority:** Medium (**MoSCoW:** Should Have) | **Story Points:** 3 | **Classification:** MVP (Sprint 6)
- **Dependencies:** `US-021`, `US-030`, `US-035`
- **User Story:**
  As a Product Owner,
  I want to see visual completion progress bars for the active Sprint and every Epic on the Dashboard,
  So that I can spot stalled Epics or off-track Sprint commitments early.
- **Acceptance Criteria:** `AC-106`, `AC-107`, `AC-108` (Active Sprint progress reflects completed vs. total stories/tasks; Epic bars reflect `done` story ratios; gracefully displays "No Active Sprint" banner when none is active).
- **Definition of Done:** Progress aggregation endpoints + Dashboard progress widgets + RTL rendering tests passing.

---

## 3. Future Scope User Stories (`US-037` to `US-041` — Unscheduled in Product Backlog)

#### `US-037` — Downstream Impact Alerts on Requirement Revision
- **Epic ID:** `EPIC-010` | **Related Requirements:** `FR-037`
- **Priority:** Low (**MoSCoW:** Could Have) | **Story Points:** 5 | **Classification:** Future Scope
- **Dependencies:** `US-032`
- **User Story:**
  As a Business Analyst,
  I want linked downstream User Stories automatically flagged for impact review whenever an approved Requirement is edited,
  So that developers never implement outdated specifications.
- **Acceptance Criteria:** `AC-109`, `AC-110`, `AC-111`
- **Definition of Done:** Requirement edit hook flags descendant stories `needsImpactReview = true`; UI alert badge & clear-flag action tested.

#### `US-038` — Convert Accepted Feedback into Requirement or Story
- **Epic ID:** `EPIC-011` | **Related Requirements:** `FR-040`
- **Priority:** Low (**MoSCoW:** Could Have) | **Story Points:** 3 | **Classification:** Future Scope
- **Dependencies:** `US-034`, `US-007`
- **User Story:**
  As a Product Owner,
  I want to convert accepted `change_request` feedback directly into a new Requirement or User Story,
  So that approved scope changes enter the engineering workflow with one click.
- **Acceptance Criteria:** `AC-112`, `AC-113`, `AC-114`
- **Definition of Done:** `POST /feedback/:id/convert` creates target artifact, links traceability, and prevents duplicate conversion.

#### `US-039` — Multi-Sprint Velocity & Burndown Trend Charts
- **Epic ID:** `EPIC-012` | **Related Requirements:** `FR-043`
- **Priority:** Low (**MoSCoW:** Could Have) | **Story Points:** 5 | **Classification:** Future Scope
- **Dependencies:** `US-028`, `US-035`
- **User Story:**
  As a Product Owner,
  I want to view historical Sprint velocity and Sprint burndown trend charts,
  So that I can forecast future Sprint capacities using empirical team data.
- **Acceptance Criteria:** `AC-115`, `AC-116`, `AC-117`
- **Definition of Done:** Historical velocity & daily burndown aggregations + responsive chart components + empty-history fallback verified.

#### `US-040` — Export Requirements & RTM Report (CSV/PDF)
- **Epic ID:** `EPIC-012` | **Related Requirements:** `FR-044`
- **Priority:** Low (**MoSCoW:** Won't Have for MVP) | **Story Points:** 5 | **Classification:** Future Scope
- **Dependencies:** `US-032`
- **User Story:**
  As a Project Owner,
  I want to export the Requirement Traceability Matrix and Product Backlog as CSV or PDF reports,
  So that I can share formal audit documentation with external clients.
- **Acceptance Criteria:** `AC-118`, `AC-119`, `AC-120`
- **Definition of Done:** Export endpoint streams sanitized CSV/PDF respecting project isolation and permissions.

#### `US-041` — Custom Project Roles & Permission Overrides UI
- **Epic ID:** `EPIC-001` | **Related Requirements:** `FR-045`
- **Priority:** Low (**MoSCoW:** Won't Have for MVP) | **Story Points:** 8 | **Classification:** Future Scope
- **Dependencies:** `US-003`, `US-006`
- **User Story:**
  As a Project Owner,
  I want to configure per-member permission overrides (`allow`/`deny`) in the project settings UI,
  So that I can tailor access for specialized team roles without changing code.
- **Acceptance Criteria:** `AC-121`, `AC-122`, `AC-123`
- **Definition of Done:** Member permission override endpoint + Settings matrix UI + effective-permission evaluation tests passing.
