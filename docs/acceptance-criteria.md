# AgileWise — Acceptance Criteria Catalog

## 1. Overview

This document defines **123 uniquely identified, testable Acceptance Criteria** (`AC-001` through `AC-123`) written in **Given-When-Then** format—three per User Story (`US-001` through `US-041`), including positive, boundary, and negative security/validation scenarios.

---

## 2. MVP Acceptance Criteria (`AC-001` to `AC-108`)

### `US-001` — User Registration (`FR-001`)
- **`AC-001`** *(Positive)*
  **Given** an unregistered user enters a valid name, unique email, and strong password (min 8 characters),
  **When** the user submits the registration form (`POST /api/v1/auth/register`),
  **Then** the system hashes the password using `bcryptjs`, creates the user record, returns `201 Created` with a JWT and sanitized user object (excluding `passwordHash`).
- **`AC-002`** *(Negative — Duplicate Email)*
  **Given** an account already exists for `alex@example.com`,
  **When** a user attempts to register again with `alex@example.com`,
  **Then** the system rejects the request with `409 Conflict` and an error code indicating the email is already registered.
- **`AC-003`** *(Negative — Invalid Input)*
  **Given** a registration payload has an invalid email format or a password shorter than 8 characters,
  **When** the user submits the registration request,
  **Then** the validator returns `400 Bad Request` with field-level validation details and no database record is created.

### `US-002` — User Login and JWT Session (`FR-002`)
- **`AC-004`** *(Positive)*
  **Given** a registered active user enters the correct email and password,
  **When** the user submits the login form (`POST /api/v1/auth/login`),
  **Then** the system returns `200 OK` with a signed JWT, updates `lastLoginAt`, and stores session state in `AuthContext`.
- **`AC-005`** *(Negative — Invalid Credentials)*
  **Given** a user submits an incorrect password or unregistered email,
  **When** the login endpoint processes the request,
  **Then** the system returns `401 Unauthorized` with a generic `"Invalid email or password"` message without revealing account existence.
- **`AC-006`** *(Negative — Expired/Tampered Token)*
  **Given** a client sends an expired or malformed JWT Bearer token to a protected route,
  **When** the `authenticate` middleware verifies the token,
  **Then** the server returns `401 Unauthorized` and the Axios interceptor clears local session state and redirects to `/login`.

### `US-003` — Project-Scoped RBAC Enforcement (`FR-003`)
- **`AC-007`** *(Positive — Authorized Capability)*
  **Given** a user holds `product_owner` membership in Project A,
  **When** the user requests a capability permitted for `product_owner` on Project A,
  **Then** `requireProjectMember` and `authorize` allow the request through to the controller.
- **`AC-008`** *(Negative — Cross-Project Isolation)*
  **Given** a user is `project_owner` in Project A but has no membership in Project B,
  **When** the user requests any endpoint scoped to Project B,
  **Then** `requireProjectMember` blocks access with `403 Forbidden`.
- **`AC-009`** *(Negative — Insufficient Role Permission)*
  **Given** a user holds `stakeholder` membership in Project A,
  **When** the user calls an endpoint requiring `story:approve` or `sprint:manage` (or visits a restricted UI route),
  **Then** the backend returns `403 Forbidden` and the frontend hides/disables restricted action controls.

### `US-004` — User Profile View & Password Update (`FR-004`)
- **`AC-010`** *(Positive)*
  **Given** an authenticated user requests their profile (`GET /api/v1/auth/me`) or updates their display name (`PATCH /api/v1/auth/me`),
  **When** the request completes,
  **Then** the updated user object is returned without `passwordHash` and `AuthContext` reflects the new name.
- **`AC-011`** *(Positive — Password Change)*
  **Given** an authenticated user provides the correct `currentPassword` and a valid `newPassword`,
  **When** submitting `PATCH /api/v1/auth/change-password`,
  **Then** the system stores the newly hashed password and allows subsequent login only with the new password.
- **`AC-012`** *(Negative — Wrong Current Password)*
  **Given** an authenticated user submits an incorrect `currentPassword`,
  **When** attempting to change the password,
  **Then** the API returns `401 Unauthorized` and leaves the existing `passwordHash` unchanged.

### `US-005` — Create, List, Update & Archive Projects (`FR-005`, `FR-006`)
- **`AC-013`** *(Positive)*
  **Given** an authenticated user enters a valid project name and unique uppercase key (e.g., `AGW`),
  **When** submitting `POST /api/v1/projects`,
  **Then** the project is created, the user is added to `projectmembers` as `project_owner`, and `201 Created` is returned.
- **`AC-014`** *(Negative — Duplicate Project Key)*
  **Given** a project with key `AGW` already exists,
  **When** any user attempts to create another project with key `AGW` (case-insensitive),
  **Then** the server returns `409 Conflict`.
- **`AC-015`** *(Positive / Isolation)*
  **Given** User X belongs to Projects 1 and 2 but not Project 3,
  **When** User X requests `GET /api/v1/projects`,
  **Then** only Projects 1 and 2 are returned, and only a `project_owner` can update settings or archive a project (`403` for other roles).

### `US-006` — Invite Project Members & Manage Roles (`FR-007`)
- **`AC-016`** *(Positive)*
  **Given** a `project_owner` invites an existing registered user by email with role `developer`,
  **When** submitting `POST /api/v1/projects/:projectId/members`,
  **Then** a `projectmembers` record is created and the invited user immediately gains access to that project.
- **`AC-017`** *(Negative — Non-Existent or Duplicate Member)*
  **Given** the target email is not registered or already belongs to the project,
  **When** the `project_owner` submits the invitation,
  **Then** the API returns `404 Not Found` (unregistered) or `409 Conflict` (already a member).
- **`AC-018`** *(Negative — Last Project Owner Protection)*
  **Given** a project has only one member with the `project_owner` role,
  **When** attempting to remove that member or downgrade their role,
  **Then** the system rejects the change with `400 Bad Request` (`"Project must retain at least one Project Owner"`).

### `US-007` — Submit Unstructured Stakeholder Requirement (`FR-008`)
- **`AC-019`** *(Positive)*
  **Given** a project member (`stakeholder`, `product_owner`, `developer`, or `project_owner`) enters a valid title, non-empty `rawText`, and `sourceType`,
  **When** submitting `POST /api/v1/projects/:projectId/requirements`,
  **Then** the requirement is persisted with `status = 'submitted'`, `submittedBy = currentUser`, and unique sequential code `KEY-REQ-N`.
- **`AC-020`** *(Negative — Empty Content)*
  **Given** a submission has an empty `title` or blank `rawText`,
  **When** the user submits the form,
  **Then** the validator returns `400 Bad Request` with clear field errors and no requirement is saved.
- **`AC-021`** *(Positive — UI Confirmation)*
  **Given** a Stakeholder submits a valid requirement in the UI,
  **When** the API returns `201 Created`,
  **Then** the new requirement code appears in the Requirements list with a `"Submitted"` status badge.

### `US-008` — View, Search & Filter Project Requirements (`FR-009`)
- **`AC-022`** *(Positive)*
  **Given** a project has requirements across multiple statuses (`submitted`, `analyzed`, `approved`),
  **When** an authorized member queries `GET /api/v1/projects/:projectId/requirements?status=analyzed&page=1&limit=10`,
  **Then** only matching project requirements are returned with accurate `meta` pagination counts.
- **`AC-023`** *(Positive — Text Search)*
  **Given** requirements exist with keyword `"authentication"` in title or `rawText`,
  **When** the user enters `"authentication"` in the search bar,
  **Then** the filtered list returns all matching requirements within the active project.
- **`AC-024`** *(Edge — No Matches)*
  **Given** a filter combination matches zero requirements,
  **When** the API returns an empty array `[]`,
  **Then** the UI displays a clear empty-state message with a reset-filters action.

### `US-009` — Inspect & Edit Requirement Details (`FR-010`)
- **`AC-025`** *(Positive)*
  **Given** a project member selects a requirement from the list,
  **When** opening the Requirement Detail view (`GET /requirements/:reqId`),
  **Then** full `rawText`, `sourceType`, `status`, author, timestamps, and any analysis summary are displayed.
- **`AC-026`** *(Positive — Authorized Edit)*
  **Given** a `product_owner` (or the original `stakeholder` while status is `submitted`) edits the title or `rawText`,
  **When** saving `PATCH /requirements/:reqId`,
  **Then** the updated fields persist and `updatedAt` refreshes.
- **`AC-027`** *(Negative — Unauthorized Edit)*
  **Given** a `developer` or a `stakeholder` who did not author the requirement (or after it is `approved`) sends a `PATCH`,
  **When** the backend evaluates permissions,
  **Then** the server returns `403 Forbidden`.

### `US-010` — Manage Requirement Lifecycle Status (`FR-010`)
- **`AC-028`** *(Positive)*
  **Given** a `product_owner` or `project_owner` transitions a requirement from `analyzed` to `approved` or `rejected`,
  **When** submitting the status update,
  **Then** `status` updates, `reviewedBy` is recorded, and the updated badge renders in the UI.
- **`AC-029`** *(Negative — Invalid Status Value)*
  **Given** a request provides an unrecognized status value (e.g., `"archived_unknown"`),
  **When** the validator checks the payload,
  **Then** the server returns `400 Bad Request`.
- **`AC-030`** *(Negative — Role Guard)*
  **Given** a `stakeholder` or `developer` attempts to set requirement status to `approved` or `rejected`,
  **When** calling `PATCH /requirements/:reqId`,
  **Then** the API returns `403 Forbidden`.

### `US-011` — Archive or Delete Unapproved Requirements (`FR-011`)
- **`AC-031`** *(Positive)*
  **Given** a requirement is in `submitted` or `rejected` status and has zero linked Epics or User Stories,
  **When** a `product_owner` confirms deletion (`DELETE /requirements/:reqId`),
  **Then** the requirement is deleted and `200 OK` is returned.
- **`AC-032`** *(Negative — Linked Traceability Conflict)*
  **Given** a requirement already has linked Epics or User Stories in `traceabilitylinks`,
  **When** a user attempts to delete it,
  **Then** the server blocks deletion with `409 Conflict` to protect traceability integrity.
- **`AC-033`** *(Negative — Unauthorized Role)*
  **Given** a `developer` or `stakeholder` attempts `DELETE /requirements/:reqId`,
  **When** the request reaches `authorize`,
  **Then** the server returns `403 Forbidden`.

### `US-012` — Requirement Source Context & Metadata Tagging (`FR-008`, `FR-009`)
- **`AC-034`** *(Positive)*
  **Given** a user selects `meeting_notes` or `interview` as `sourceType` when submitting/editing a requirement,
  **When** the requirement is saved and viewed,
  **Then** the source badge and submitter name display accurately on both list cards and detail view.
- **`AC-035`** *(Negative — Invalid Source Type)*
  **Given** a payload supplies an unsupported `sourceType` string,
  **When** submitting the requirement,
  **Then** the validator returns `400 Bad Request`.
- **`AC-036`** *(Positive — Filter by Source)*
  **Given** requirements exist across multiple `sourceType` values,
  **When** filtering by `sourceType=email`,
  **Then** only email-sourced requirements for the active project are returned.

### `US-013` — Trigger Server-Side Gemini AI Analysis (`FR-012`)
- **`AC-037`** *(Positive)*
  **Given** a `product_owner` or `project_owner` clicks "Analyze Requirement" on a `submitted` requirement,
  **When** `POST /api/v1/projects/:projectId/ai/requirements/:reqId/analyze` runs,
  **Then** the backend invokes the Google Gemini API using server-side `GEMINI_API_KEY`, validates the structured JSON output, and returns `200 OK` with the analysis payload.
- **`AC-038`** *(Security — Key Isolation)*
  **Given** the React frontend is built (`npm run build`),
  **When** inspecting `client/dist` assets and browser network payloads,
  **Then** `GEMINI_API_KEY` never appears anywhere in client code or HTTP responses.
- **`AC-039`** *(Negative — Unauthorized Trigger)*
  **Given** a `developer` or `stakeholder` calls the AI analyze endpoint,
  **When** `authorize('requirement:analyze')` runs,
  **Then** the server returns `403 Forbidden` without invoking Gemini.

### `US-014` — View Functional/NFR Classification & Priority Suggestion (`FR-013`, `FR-014`)
- **`AC-040`** *(Positive)*
  **Given** a Gemini analysis completes on a mixed requirement containing login behavior and latency constraints,
  **When** inspecting the AI Analysis panel,
  **Then** `classification.primaryType` (`functional`/`non_functional`/`mixed`), `nfrCategories`, and extracted statements display clearly.
- **`AC-041`** *(Positive — Priority Suggestion)*
  **Given** the AI analysis returns `suggestedPriority` (`must`, `should`, `could`, `wont`) and `rationale`,
  **When** viewing the requirement analysis,
  **Then** both the suggested priority badge and rationale render, and the PO can override `suggestedPriority` before approval.
- **`AC-042`** *(Negative — Invalid Classification Enum from Model)*
  **Given** a mocked Gemini response contains an unrecognized `primaryType` or `moscow` value,
  **When** `aiService` validates the JSON schema,
  **Then** validation rejects the malformed response rather than persisting invalid enums.

### `US-015` — Detect Ambiguities, Gaps & Completeness Score (`FR-023`)
- **`AC-043`** *(Positive)*
  **Given** a requirement contains vague language (e.g., *"The system should be fast and handle users properly"*),
  **When** AI analysis completes with high-severity ambiguities,
  **Then** each ambiguity displays `issue`, `severity`, `affectedExcerpt`, and `clarificationQuestion`, and the requirement transitions to `clarification_needed`.
- **`AC-044`** *(Positive — Completeness Score)*
  **Given** an analysis returns `completenessScore` between `0` and `100`,
  **When** rendered in the UI,
  **Then** a visual score indicator displays the numeric percentage and missing-information summary.
- **`AC-045`** *(Boundary — Out-of-Range Completeness Score)*
  **Given** a mocked Gemini payload returns `completenessScore > 100` or `< 0`,
  **When** the server schema validator runs,
  **Then** the payload fails validation cleanly and is not stored as valid output.

### `US-016` — Track and Resolve Ambiguity Clarification Questions (`FR-024`)
- **`AC-046`** *(Positive)*
  **Given** a requirement has an unresolved ambiguity flag,
  **When** a `product_owner` enters a `resolutionNote` and marks the flag resolved,
  **Then** `resolved = true` and the `resolutionNote` persist on the requirement.
- **`AC-047`** *(Positive — Status Readiness)*
  **Given** all high-severity ambiguity flags on a `clarification_needed` requirement are resolved,
  **When** the last flag is marked resolved,
  **Then** unresolved ambiguity count drops to `0` and the requirement becomes eligible for `analyzed`/`approved`.
- **`AC-048`** *(Negative — Empty Resolution Note)*
  **Given** a user tries to mark an ambiguity flag resolved without providing a `resolutionNote`,
  **When** submitting the update,
  **Then** the server returns `400 Bad Request`.

### `US-017` — AI Run Audit History & Graceful Error Recovery (`FR-015`)
- **`AC-049`** *(Positive)*
  **Given** an AI analysis succeeds,
  **When** querying `GET /api/v1/projects/:projectId/ai/requirements/:reqId/runs`,
  **Then** the run record lists `modelName`, `latencyMs`, `status = 'completed'`, `triggeredBy`, and `createdAt`.
- **`AC-050`** *(Negative — Gemini Timeout / Failure Recovery)*
  **Given** the Gemini API times out or returns unparseable text while requirement status is `analyzing`,
  **When** the error handler in `aiService` catches the failure,
  **Then** it records `status = 'failed'` with `errorMessage` in `aianalyses`, reverts the requirement status back to `submitted`, and returns `502`/`503` with a friendly retry message.
- **`AC-051`** *(Negative — Rate Limit Guard)*
  **Given** a user exceeds the configured AI endpoint rate limit threshold,
  **When** sending another `/analyze` request,
  **Then** the rate-limiter middleware returns `429 Too Many Requests` without calling Gemini.

### `US-018` — AI Candidate Epic & User Story Generation Preview (`FR-016`, `FR-018`)
- **`AC-052`** *(Positive)*
  **Given** an AI analysis completes on a valid requirement,
  **When** inspecting `parsedOutput.proposedEpics`,
  **Then** candidate Epics and child User Stories (`title`, `asA`, `iWant`, `soThat`, Fibonacci `storyPoints`, `priority`) display in the Proposal Preview panel.
- **`AC-053`** *(Safety — Human-in-the-Loop Gate)*
  **Given** `/analyze` has just completed and generated 2 candidate Epics and 4 candidate Stories,
  **When** checking `epics` and `userstories` collections prior to `/approve`,
  **Then** zero live Epic or User Story documents have been inserted.
- **`AC-054`** *(Negative — Non-Fibonacci Suggested Points)*
  **Given** a mocked Gemini output proposes `storyPoints: 4` (not in `[1, 2, 3, 5, 8, 13]`),
  **When** the server validates/normalizes proposals,
  **Then** invalid point sizes are rejected or snapped/flagged by schema validation before persistence.

### `US-019` — AI Candidate Acceptance Criteria Generation Preview (`FR-021`)
- **`AC-055`** *(Positive)*
  **Given** AI analysis produces candidate User Stories,
  **When** inspecting each proposed story in the preview panel,
  **Then** each story includes at least one structured *Given / When / Then* criterion.
- **`AC-056`** *(Positive — Inline Preview Display)*
  **Given** a candidate story has multiple generated criteria,
  **When** expanding the story preview card,
  **Then** all `given`, `when`, and `then` statements render readably and can be edited before approval.
- **`AC-057`** *(Negative — Incomplete GWT Object)*
  **Given** a mocked AI criterion is missing `then` or contains empty strings,
  **When** schema validation runs,
  **Then** the malformed proposal is caught and rejected.

### `US-020` — Review, Edit & Approve AI Proposals into Product Backlog (`FR-019`, `FR-035`)
- **`AC-058`** *(Positive)*
  **Given** a `product_owner` edits a candidate story title, selects 1 Epic and 2 of 3 candidate Stories, and submits `POST /ai/runs/:runId/approve`,
  **When** approval succeeds,
  **Then** only the selected items are inserted into `epics`, `userstories` (`sourceType = 'ai_generated'`), and `acceptancecriteria`, corresponding `traceabilitylinks` are created, and the requirement updates to `approved`.
- **`AC-059`** *(Negative — Duplicate Approval)*
  **Given** an `AiAnalysis` run already has `status = 'approved'`,
  **When** a user submits `/approve` again for the same `runId`,
  **Then** the API returns `409 Conflict` to prevent duplicate backlog items.
- **`AC-060`** *(Negative — Unauthorized Role)*
  **Given** a `developer` or `stakeholder` calls `POST /ai/runs/:runId/approve`,
  **When** `authorize` runs,
  **Then** the server returns `403 Forbidden`.

### `US-021` — Manual Epic Creation, Editing & Story Rollup (`FR-017`)
- **`AC-061`** *(Positive)*
  **Given** a `product_owner` submits a valid Epic title, description, and priority (`POST /epics`),
  **When** creation succeeds,
  **Then** the Epic is saved with `code = KEY-EP-N` and `sourceType = 'manual'`.
- **`AC-062`** *(Positive — Progress Rollup)*
  **Given** an Epic has 4 linked User Stories where 2 have `status = 'done'`,
  **When** viewing the Epics list or Epic detail page,
  **Then** the Epic progress indicator displays `2 / 4 stories (50%)`.
- **`AC-063`** *(Negative — Delete Epic with Active Stories)*
  **Given** an Epic has linked User Stories,
  **When** attempting `DELETE /epics/:epicId`,
  **Then** the system returns `409 Conflict` (or requires archiving instead of destructive delete).

### `US-022` — Manual User Story Creation, Editing & Estimation (`FR-020`)
- **`AC-064`** *(Positive)*
  **Given** a `product_owner` submits a valid story (`title`, `asA`, `iWant`, `soThat`, `storyPoints: 5`, optional `epicId`),
  **When** `POST /stories` succeeds,
  **Then** the story is saved with `KEY-US-N`, `sourceType = 'manual'`, and `sprintId = null`.
- **`AC-065`** *(Negative — Invalid Story Points)*
  **Given** a story payload sets `storyPoints = 7` or `-3` (not in Fibonacci `[1, 2, 3, 5, 8, 13]`),
  **When** the validator checks the payload,
  **Then** the server returns `400 Bad Request`.
- **`AC-066`** *(Negative — Missing Story Format Fields)*
  **Given** a story submission omits `iWant` or `soThat`,
  **When** submitting the form,
  **Then** validation fails with `400 Bad Request`.

### `US-023` — Manage & Verify Story Acceptance Criteria (`FR-022`)
- **`AC-067`** *(Positive — CRUD)*
  **Given** a `product_owner` adds or edits a *Given / When / Then* criterion on an existing story,
  **When** saving (`POST`/`PATCH /stories/:storyId/criteria`),
  **Then** the criterion persists in `acceptancecriteria` in the specified `order`.
- **`AC-068`** *(Positive — Verification)*
  **Given** a `developer` or `product_owner` marks a criterion status as `met` or `failed`,
  **When** `PATCH /stories/:storyId/criteria/:acId` completes,
  **Then** `status`, `verifiedBy`, and `verifiedAt` are recorded and the story's criteria completion ratio updates.
- **`AC-069`** *(Negative — Stakeholder Mutation)*
  **Given** a `stakeholder` attempts to add, delete, or verify an Acceptance Criterion,
  **When** calling the criteria API,
  **Then** the server returns `403 Forbidden`.

### `US-024` — View, Filter & Reorder Prioritized Product Backlog (`FR-025`, `FR-026`)
- **`AC-070`** *(Positive — Filtering & Sorting)*
  **Given** a project has 5 stories in the Product Backlog (`sprintId = null`) and 3 stories in a Sprint (`sprintId != null`),
  **When** viewing `GET /backlog`,
  **Then** only the 5 unscheduled stories are returned, ordered ascending by `backlogOrder`, and filterable by `epicId`, `priority`, and `status`.
- **`AC-071`** *(Positive — Readiness Indicator)*
  **Given** Story A has >= 1 Acceptance Criterion and no unresolved ambiguity on its linked Requirement, while Story B has 0 criteria,
  **When** viewing the Product Backlog UI,
  **Then** Story A shows a `"Ready"` indicator and Story B shows `"Needs Refinement"`.
- **`AC-072`** *(Positive / Negative — Reorder Persistence & RBAC)*
  **Given** a `product_owner` reorders stories via `PATCH /backlog/reorder`,
  **When** refreshing the page,
  **Then** the new `backlogOrder` persists; if a `developer` or `stakeholder` calls `PATCH /backlog/reorder`, the server returns `403 Forbidden`.

### `US-025` — Bulk Assign Ready Backlog Stories to a Sprint (`FR-027`)
- **`AC-073`** *(Positive)*
  **Given** a `product_owner` selects 3 ready stories and a `planned` Sprint,
  **When** submitting `POST /backlog/assign-sprint`,
  **Then** all 3 stories receive the target `sprintId` and update to `status = 'in_sprint'`.
- **`AC-074`** *(Negative — Target Sprint Completed)*
  **Given** the target Sprint has `status = 'completed'` or `'cancelled'`,
  **When** attempting to bulk-assign stories to it,
  **Then** the API returns `400 Bad Request`.
- **`AC-075`** *(Negative — Empty Story List)*
  **Given** the `storyIds` array is empty,
  **When** submitting bulk assignment,
  **Then** the validator returns `400 Bad Request`.

### `US-026` — Create and Configure Time-Boxed Sprints (`FR-028`)
- **`AC-076`** *(Positive)*
  **Given** a `product_owner` enters Sprint name, goal, valid `startDate < endDate`, and `capacityPoints: 20`,
  **When** submitting `POST /sprints`,
  **Then** the Sprint is created with `status = 'planned'` and returns `201 Created`.
- **`AC-077`** *(Negative — Invalid Date Range or Capacity)*
  **Given** `endDate <= startDate` or `capacityPoints <= 0`,
  **When** submitting Sprint creation,
  **Then** the validator returns `400 Bad Request`.
- **`AC-078`** *(Negative — Unauthorized Role)*
  **Given** a `developer` or `stakeholder` attempts to create or edit a Sprint,
  **When** calling `/sprints`,
  **Then** the server returns `403 Forbidden`.

### `US-027` — Plan Sprint Scope with Live Capacity Tracking (`FR-029`)
- **`AC-079`** *(Positive)*
  **Given** a `planned` Sprint has `capacityPoints = 20` and 13 points assigned,
  **When** adding a 5-point story,
  **Then** the Sprint Planning UI updates committed points to `18 / 20`.
- **`AC-080`** *(Boundary — Overcommitment Warning)*
  **Given** committed points exceed `capacityPoints` (e.g., `23 / 20`),
  **When** viewing the Sprint Planning capacity meter,
  **Then** a visible overcommitment warning indicator highlights the excess points without crashing.
- **`AC-081`** *(Positive — Unassign Story)*
  **Given** a story is removed from a `planned` Sprint back to the Product Backlog,
  **When** the update saves,
  **Then** `sprintId` becomes `null`, `status` reverts to `ready`, and committed points decrease accordingly.

### `US-028` — Start and Complete Sprint with Unfinished Story Rollover (`FR-030`)
- **`AC-082`** *(Positive — Start Sprint)*
  **Given** no Sprint is currently `active` in the project and a `planned` Sprint has >= 1 story,
  **When** the `product_owner` triggers `POST /sprints/:sprintId/start`,
  **Then** the Sprint transitions to `active` and snapshots `committedPoints`.
- **`AC-083`** *(Negative — Concurrent Active Sprint)*
  **Given** Project A already has an `active` Sprint,
  **When** attempting to start a second `planned` Sprint in Project A,
  **Then** the API returns `409 Conflict`.
- **`AC-084`** *(Positive — Complete Sprint & Rollover)*
  **Given** an `active` Sprint has 3 `done` stories (13 pts) and 1 `in_progress` story (5 pts),
  **When** the `product_owner` triggers `POST /sprints/:sprintId/complete`,
  **Then** the Sprint becomes `completed` with `completedPoints = 13`, and the unfinished story automatically moves back to the Product Backlog (`sprintId = null`, `status = 'ready'`).

### `US-029` — Decompose Sprint Stories into Tasks & Assign Owners (`FR-031`, `FR-032`, `FR-035`)
- **`AC-085`** *(Positive)*
  **Given** a `developer` or `product_owner` creates a task under a Sprint User Story with `taskType = 'backend'` and `estimatedHours = 4`,
  **When** `POST /tasks` succeeds,
  **Then** the task is created with `code = KEY-TSK-N`, `status = 'todo'`, and a `UserStory -> Task` edge in `traceabilitylinks`.
- **`AC-086`** *(Negative — Non-Member Assignee)*
  **Given** a task create/update payload specifies an `assigneeId` belonging to a user outside the project,
  **When** the service validates assignee membership,
  **Then** the server returns `400 Bad Request`.
- **`AC-087`** *(Negative — Negative Hours)*
  **Given** `estimatedHours < 0` or `remainingHours < 0`,
  **When** submitting the task form,
  **Then** validation fails with `400 Bad Request`.

### `US-030` — View Active Sprint Kanban Board (`FR-033`)
- **`AC-088`** *(Positive)*
  **Given** an `active` Sprint exists with tasks across statuses,
  **When** opening the Kanban Board page,
  **Then** all five columns (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`) render with accurate column counts and task cards (`code`, `story` tag, `taskType`, `assignee`, `hours`).
- **`AC-089`** *(Edge — No Active Sprint)*
  **Given** a project currently has zero `active` Sprints,
  **When** opening the Kanban Board page,
  **Then** the UI displays a clear `"No Active Sprint"` empty state with a link to Sprint Planning (for POs).
- **`AC-090`** *(Positive — Cross-Role Read Access)*
  **Given** a `stakeholder` opens the Kanban Board view (read-only),
  **When** viewing the board,
  **Then** task cards display cleanly without edit/move controls.

### `US-031` — Transition Task Status & Filter Kanban Board (`FR-034`)
- **`AC-091`** *(Positive — Status Transition)*
  **Given** a `developer` moves a task from `todo` to `in_progress` (`PATCH /tasks/:taskId/status`),
  **When** the API succeeds,
  **Then** the task updates in MongoDB and remains in the `In Progress` column after reload.
- **`AC-092`** *(Positive — Multi-Filter)*
  **Given** the active Sprint has tasks across multiple assignees and task types,
  **When** filtering by `assigneeId` and `taskType = 'frontend'`,
  **Then** only matching task cards remain visible on the board.
- **`AC-093`** *(Negative — Stakeholder Task Mutation)*
  **Given** a `stakeholder` sends `PATCH /tasks/:taskId/status`,
  **When** `authorize('task:move')` checks permissions,
  **Then** the server returns `403 Forbidden`.

### `US-032` — Requirement Traceability Matrix (RTM) & Coverage Gap Detection (`FR-035`, `FR-036`)
- **`AC-094`** *(Positive — End-to-End Matrix)*
  **Given** Requirement `AGW-REQ-1` derives `AGW-EP-1` -> `AGW-US-1` -> 2 Acceptance Criteria -> 2 Tasks,
  **When** viewing `GET /traceability/matrix`,
  **Then** the RTM row displays the complete chain from `AGW-REQ-1` down to task completion status.
- **`AC-095`** *(Positive — Gap & Orphan Detection)*
  **Given** `AGW-REQ-2` has zero linked stories and `AGW-US-3` has zero Acceptance Criteria,
  **When** viewing `GET /traceability/coverage` and the RTM Gap Alerts panel,
  **Then** `AGW-REQ-2` is flagged `"Uncovered Requirement"` and `AGW-US-3` is flagged `"Missing Acceptance Criteria"`.
- **`AC-096`** *(Negative — Invalid Manual Link Target)*
  **Given** a `product_owner` attempts `POST /traceability/links` referencing a `targetId` in another project or non-existent entity,
  **When** `traceabilityService` validates both endpoints,
  **Then** the API returns `400`/`404` without creating a broken link.

### `US-033` — Submit Stakeholder Feedback on Project Artifacts (`FR-038`)
- **`AC-097`** *(Positive)*
  **Given** a `stakeholder` selects a User Story, chooses `category = 'change_request'`, and enters a comment,
  **When** submitting `POST /feedback`,
  **Then** the feedback saves with `status = 'open'`, `submittedBy`, and target artifact reference.
- **`AC-098`** *(Negative — Empty Comment or Invalid Target)*
  **Given** `comment` is blank or `targetId` does not belong to the active project,
  **When** submitting `POST /feedback`,
  **Then** the API returns `400 Bad Request` / `404 Not Found`.
- **`AC-099`** *(Positive — List & Filter)*
  **Given** multiple feedback items exist across categories,
  **When** filtering `GET /feedback` by `status=open` or `category=concern`,
  **Then** matching items render with submitter name and linked artifact code.

### `US-034` — Triage and Resolve Stakeholder Feedback (`FR-039`)
- **`AC-100`** *(Positive)*
  **Given** a `product_owner` triages an `open` feedback item to `accepted` or `resolved` with a `resolutionNote`,
  **When** submitting `PATCH /feedback/:feedbackId/triage`,
  **Then** `status`, `triagedBy`, and `resolutionNote` persist and display to the stakeholder.
- **`AC-101`** *(Negative — Missing Resolution Note on Close)*
  **Given** a `product_owner` sets status to `declined` or `resolved` with an empty `resolutionNote`,
  **When** calling the triage endpoint,
  **Then** the validator returns `400 Bad Request`.
- **`AC-102`** *(Negative — Unauthorized Triage)*
  **Given** a `developer` or `stakeholder` calls `PATCH /feedback/:feedbackId/triage`,
  **When** `authorize('feedback:triage')` runs,
  **Then** the server returns `403 Forbidden`.

### `US-035` — Role-Tailored Project Overview KPI Dashboard (`FR-041`)
- **`AC-103`** *(Positive)*
  **Given** a project contains requirements, ambiguities, backlog stories, active Sprint tasks, and open feedback,
  **When** loading `GET /analytics/overview`,
  **Then** accurate live counts are returned and rendered in the Dashboard KPI cards.
- **`AC-104`** *(Edge — Empty Project Zero State)*
  **Given** a newly created project has zero requirements, stories, sprints, or feedback,
  **When** opening the Dashboard,
  **Then** KPI cards display `0` cleanly with quick-start actions and zero console/API errors.
- **`AC-105`** *(Positive — Stakeholder Scope)*
  **Given** a `stakeholder` opens the Dashboard,
  **When** viewing KPIs,
  **Then** summary progress and requirement/feedback counts display without exposing restricted PO/Admin action buttons.

### `US-036` — Active Sprint Progress & Epic Completion Tracking (`FR-042`)
- **`AC-106`** *(Positive — Active Sprint Progress)*
  **Given** the active Sprint has 10 tasks where 6 are `done`,
  **When** viewing the Dashboard Sprint Progress widget,
  **Then** progress displays `60%` task completion alongside remaining story points.
- **`AC-107`** *(Positive — Epic Completion Bars)*
  **Given** a project has 3 active Epics with varying story completion ratios,
  **When** viewing the Dashboard Epic Progress list,
  **Then** each Epic displays its title, code, and accurate completion percentage bar.
- **`AC-108`** *(Edge — No Active Sprint)*
  **Given** no Sprint is currently `active`,
  **When** rendering the Sprint Progress widget,
  **Then** a clean `"No Active Sprint"` informational card displays instead of broken percentages.

---

## 3. Future Scope Acceptance Criteria (`AC-109` to `AC-123`)

### `US-037` — Downstream Impact Alerts on Requirement Revision (`FR-037`)
- **`AC-109`** *(Positive)*: **Given** an `approved` Requirement has 2 linked Stories via `traceabilitylinks`, **When** a PO edits `rawText`, **Then** both linked Stories are marked `needsImpactReview = true`.
- **`AC-110`** *(Positive)*: **Given** a Story has `needsImpactReview = true`, **When** viewing Backlog or Sprint cards, **Then** an impact warning badge is shown until cleared by a PO.
- **`AC-111`** *(Negative)*: **Given** a Requirement has no linked Stories, **When** editing it, **Then** no errors occur and zero unrelated project stories are modified.

### `US-038` — Convert Accepted Feedback into Requirement or Story (`FR-040`)
- **`AC-112`** *(Positive)*: **Given** feedback has `status = 'accepted'`, **When** PO triggers `POST /feedback/:id/convert`, **Then** a new Requirement or Story is created, linked in `traceabilitylinks`, and `convertedRequirementId` is saved.
- **`AC-113`** *(Negative — Non-Accepted Feedback)*: **Given** feedback status is `open` or `declined`, **When** attempting conversion, **Then** the API returns `400 Bad Request`.
- **`AC-114`** *(Negative — Already Converted)*: **Given** `convertedRequirementId` is already populated, **When** attempting conversion again, **Then** the server returns `409 Conflict`.

### `US-039` — Multi-Sprint Velocity & Burndown Trend Charts (`FR-043`)
- **`AC-115`** *(Positive)*: **Given** at least 2 Sprints are `completed`, **When** loading `/analytics/velocity`, **Then** committed vs. completed points per Sprint render in a trend chart.
- **`AC-116`** *(Positive)*: **Given** an `active` Sprint has task hour/point updates over multiple days, **When** loading `/analytics/sprint-burndown/:sprintId`, **Then** ideal vs. actual remaining work displays cleanly.
- **`AC-117`** *(Edge)*: **Given** zero Sprints are completed, **When** viewing the Velocity panel, **Then** an informative empty state displays instead of an empty chart axis error.

### `US-040` — Export Requirements & RTM Report (`FR-044`)
- **`AC-118`** *(Positive)*: **Given** a PO or Project Owner requests CSV export of the RTM, **When** calling the export endpoint, **Then** a valid UTF-8 CSV file downloads matching project data.
- **`AC-119`** *(Security — Formula Injection Sanitization)*: **Given** a requirement title begins with `=`, `+`, `-`, or `@`, **When** exporting CSV, **Then** spreadsheet formula characters are neutralized.
- **`AC-120`** *(Negative — Unauthorized Role)*: **Given** a `stakeholder` requests report export without permission, **When** calling the export route, **Then** the server returns `403 Forbidden`.

### `US-041` — Custom Project Roles & Permission Overrides UI (`FR-045`)
- **`AC-121`** *(Positive)*: **Given** a `project_owner` adds `customPermissions.allow = ['story:approve']` for a specific member, **When** saving member permissions, **Then** the member gains `story:approve` only inside that project.
- **`AC-122`** *(Positive — Deny Override)*: **Given** `customPermissions.deny` revokes a default role permission, **When** that member attempts the denied action, **Then** `authorize` returns `403 Forbidden`.
- **`AC-123`** *(Negative)*: **Given** a non-`project_owner` attempts to modify `customPermissions`, **When** calling the member permission endpoint, **Then** the server returns `403 Forbidden`.
