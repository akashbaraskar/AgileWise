# AgileWise — Functional Requirements Specification

## 1. Overview & Conventions

This document defines **45 uniquely identified Functional Requirements** (`FR-001` through `FR-045`) across all **15 core AgileWise modules**.

- **MoSCoW Priority:** `Must Have`, `Should Have`, `Could Have`, `Won't Have for MVP`.
- **Implementation Priority:** `High`, `Medium`, `Low`.
- **Scope:** `MVP` (40 requirements) vs. `Future Scope` (5 requirements: `FR-037`, `FR-040`, `FR-043`, `FR-044`, `FR-045`).

---

## 2. Functional Requirements by Module

### Module 1: Authentication and Authorization (`EPIC-001`)

#### `FR-001` — User Registration
- **Related Module:** Authentication and Authorization
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow new users to create an AgileWise account by providing full name, unique email address, and password. Passwords must be hashed with `bcryptjs` prior to storage.
- **Acceptance Criteria:**
  - Valid registration creates an active user record, omits `passwordHash` from API responses, and returns a signed JWT.
  - Duplicate email addresses or invalid password/email inputs return HTTP `400`/`409` with field-level validation details.

#### `FR-002` — User Login and JWT Authentication
- **Related Module:** Authentication and Authorization
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Authenticate registered users via email and password and issue a signed JSON Web Token (JWT) used as a Bearer token for protected REST endpoints.
- **Acceptance Criteria:**
  - Valid credentials return `200 OK` with user metadata and JWT; `lastLoginAt` is updated.
  - Incorrect credentials return a generic `401 Unauthorized` message without leaking whether the email exists.

#### `FR-003` — Project-Scoped Role-Based Access Control (RBAC)
- **Related Module:** Authentication and Authorization
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Enforce capability-based authorization (`authenticate`, `requireProjectMember`, `authorize(permission)`) across backend endpoints and mirror permission visibility in the React UI for `project_owner`, `product_owner`, `developer`, and `stakeholder`.
- **Acceptance Criteria:**
  - Requests lacking a valid JWT return `401`; authenticated users accessing projects they do not belong to or actions outside their role permissions return `403 Forbidden`.
  - UI routes redirect unauthenticated users to `/login` and hide/disable unauthorized controls.

#### `FR-004` — User Profile & Password Management
- **Related Module:** Authentication and Authorization
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow authenticated users to inspect their profile (`GET /auth/me`), update display name/avatar, and securely change their password after verifying their current password.
- **Acceptance Criteria:**
  - Profile updates persist and reflect in session context; password change rejects incorrect current passwords with `401`.

---

### Module 2: Project Management (`EPIC-002`)

#### `FR-005` — Create and Configure Project
- **Related Module:** Project Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Enable authenticated users to create a new AgileWise project with name, unique uppercase project key (e.g., `AGW`), description, and default sprint settings, automatically assigning the creator as `project_owner`.
- **Acceptance Criteria:**
  - Creating a project creates both the `projects` document and the creator's `projectmembers` record (`project_owner`) atomically.
  - Duplicate project keys return `409 Conflict`.

#### `FR-006` — View, Update, and Archive Projects
- **Related Module:** Project Management
- **Priority:** Medium | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow users to list all projects they belong to, switch active project context, update project metadata, and archive inactive projects.
- **Acceptance Criteria:**
  - `GET /projects` returns only projects where the user holds an active `projectmembers` record.
  - Only `project_owner` can edit project settings or archive a project.

#### `FR-007` — Manage Project Members and Roles
- **Related Module:** Project Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow a `project_owner` to invite registered users by email into a project with an assigned role, change a member's role, or remove a member from the project.
- **Acceptance Criteria:**
  - Inviting an unregistered email returns `404` with a clear prompt; duplicate membership returns `409`.
  - System prevents removing or demoting the last remaining `project_owner` of a project.

---

### Module 3: Requirement Management (`EPIC-003`)

#### `FR-008` — Submit Unstructured Stakeholder Requirement
- **Related Module:** Requirement Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow project members (including Stakeholders) to submit unstructured requirement text (`rawText`), a concise title, and source context (`stakeholder_form`, `meeting_notes`, `email`, `interview`, `document`, `other`), auto-assigning a sequential project code (`KEY-REQ-N`).
- **Acceptance Criteria:**
  - Valid submission saves the requirement with `status = 'submitted'`, `submittedBy = req.user._id`, and unique sequential `code`.
  - Missing title or empty `rawText` returns `400` validation error.

#### `FR-009` — View, Search, and Filter Requirements
- **Related Module:** Requirement Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Provide paginated, project-isolated listing and inspection of requirements with search by title/text and filters by status, requirement type (`functional`, `non_functional`, `mixed`, `unclassified`), and suggested priority.
- **Acceptance Criteria:**
  - Search and filter combinations return accurate matching project requirements with pagination metadata (`page`, `limit`, `total`).
  - Users cannot view requirements belonging to projects where they are not members.

#### `FR-010` — Edit Requirement and Manage Lifecycle Status
- **Related Module:** Requirement Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Project Owners / Product Owners (and Stakeholders for their own `submitted` requirements) to edit requirement details, and allow POs to transition lifecycle status (`submitted`, `analyzing`, `analyzed`, `clarification_needed`, `approved`, `rejected`, `implemented`).
- **Acceptance Criteria:**
  - Valid edits update the document and timestamp; invalid status transitions are rejected with `400`.
  - Stakeholders cannot approve or reject requirements.

#### `FR-011` — Archive or Delete Unapproved Requirements
- **Related Module:** Requirement Management
- **Priority:** Low | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Project Owners / Product Owners to delete or reject draft/unapproved requirements that have no downstream linked Epics or User Stories.
- **Acceptance Criteria:**
  - Unlinked `submitted`/`rejected` requirements can be deleted cleanly; attempting to delete a requirement linked to active backlog items is blocked with `409 Conflict`.

---

### Module 4: AI Requirement Analysis (`EPIC-004`)

#### `FR-012` — Trigger Server-Side Gemini AI Requirement Analysis
- **Related Module:** AI Requirement Analysis
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Enable Project Owners and Product Owners to trigger AI analysis on a submitted requirement. The Express backend sends the requirement and project context to the **Google Gemini API** using a strictly server-side API key.
- **Acceptance Criteria:**
  - Requirement transitions temporarily to `analyzing`, invokes Gemini on the server, and transitions to `analyzed` (or `clarification_needed` when high-severity ambiguities exist).
  - `GEMINI_API_KEY` is never returned in responses or bundled in `client/`.

#### `FR-013` — Functional vs. Non-Functional Requirement Classification
- **Related Module:** AI Requirement Analysis
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Extract normalized statements from the raw input and classify the requirement as `functional`, `non_functional`, or `mixed`, tagging applicable NFR categories (e.g., `security`, `performance`, `usability`, `reliability`, `maintainability`).
- **Acceptance Criteria:**
  - Persisted AI analysis includes `classification.primaryType`, `nfrCategories`, and itemized functional/non-functional statements.

#### `FR-014` — AI MoSCoW Priority Suggestion
- **Related Module:** AI Requirement Analysis
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Generate a suggested MoSCoW priority (`must`, `should`, `could`, `wont`) accompanied by a concise business/technical rationale for Product Owner review.
- **Acceptance Criteria:**
  - Analysis output displays the suggested priority and rationale; POs can accept or override it before approval.

#### `FR-015` — AI Analysis Run Audit History & Error Recovery
- **Related Module:** AI Requirement Analysis
- **Priority:** Medium | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Store every AI execution in an immutable `aianalyses` record capturing model name, latency, token usage, status (`completed`, `failed`, `partially_approved`, `approved`), and validated output. Recover gracefully if Gemini fails or returns malformed JSON.
- **Acceptance Criteria:**
  - Failed Gemini calls record `status = 'failed'` with diagnostic error message, revert requirement status from `analyzing` back to `submitted`, and return a user-friendly `502`/`503` message.

---

### Module 5: Epic Generation (`EPIC-005`)

#### `FR-016` — AI-Assisted Candidate Epic Generation
- **Related Module:** Epic Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Produce structured candidate Epics (title, description, business value, priority) inside the AI analysis output without writing them to the live `epics` collection until approved by a human user.
- **Acceptance Criteria:**
  - Candidate Epics appear in the AI review UI and remain isolated in `aianalyses.parsedOutput` prior to approval.

#### `FR-017` — Manual Epic Creation, Editing, and Progress Rollup
- **Related Module:** Epic Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Product Owners / Project Owners to manually create, update, archive, and inspect Epics (`KEY-EP-N`), displaying aggregated story count and completion percentage across linked User Stories.
- **Acceptance Criteria:**
  - Epic detail displays all child stories and accurate `done / total` progress metrics.

---

### Module 6: User Story Generation (`EPIC-005`)

#### `FR-018` — AI-Assisted User Story Generation
- **Related Module:** User Story Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Generate structured candidate User Stories formatted with `title`, `asA`, `iWant`, `soThat`, suggested Fibonacci `storyPoints`, and `priority` inside the AI analysis proposal.
- **Acceptance Criteria:**
  - Every generated candidate story contains non-empty `asA`, `iWant`, and `soThat` fields and valid Fibonacci story points.

#### `FR-019` — Human-in-the-Loop AI Proposal Review and Approval
- **Related Module:** User Story Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Product Owners / Project Owners to review, edit inline, select/deselect, and approve AI-generated Epics, User Stories, and Acceptance Criteria into the active Product Backlog, automatically linking them to the source Requirement.
- **Acceptance Criteria:**
  - Approving selected items creates live `epics`, `userstories` (`sourceType: 'ai_generated'`), `acceptancecriteria`, and `traceabilitylinks`, and marks the requirement `approved`.
  - Unselected proposals are not added to the backlog.

#### `FR-020` — Manual User Story CRUD and Estimation
- **Related Module:** User Story Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow authorized users to create, edit, estimate (Fibonacci `1, 2, 3, 5, 8, 13`), assign, and delete draft/ready User Stories (`KEY-US-N`) linked optionally to an Epic and Requirement.
- **Acceptance Criteria:**
  - Story form enforces `asA`, `iWant`, `soThat`, and valid Fibonacci point values; invalid values return `400`.

---

### Module 7: Acceptance Criteria Generation (`EPIC-006`)

#### `FR-021` — AI-Assisted Acceptance Criteria Generation
- **Related Module:** Acceptance Criteria Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Generate testable *Given / When / Then* Acceptance Criteria for each AI-proposed User Story, editable prior to backlog promotion.
- **Acceptance Criteria:**
  - Every AI-proposed story includes at least one structured `given`, `when`, `then` criterion that persists into `acceptancecriteria` upon approval.

#### `FR-022` — Acceptance Criteria Management & Verification
- **Related Module:** Acceptance Criteria Generation
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Product Owners to add, edit, reorder, or delete Acceptance Criteria on a story, and allow Developers/POs to mark each criterion `pending`, `met`, or `failed` (recording `verifiedBy` and `verifiedAt`).
- **Acceptance Criteria:**
  - Story cards display criteria completion counts (e.g., `2 / 3 met`); transitioning a criterion updates verification metadata.

---

### Module 8: Requirement Ambiguity Detection (`EPIC-004`)

#### `FR-023` — AI Ambiguity, Contradiction & Completeness Analysis
- **Related Module:** Requirement Ambiguity Detection
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Detect vague terms, missing actors, unhandled error paths, missing NFR targets, and conflicting statements during Gemini analysis, producing structured `ambiguityFlags` (`issue`, `severity`, `clarificationQuestion`, `affectedExcerpt`) and a `completenessScore` (`0–100`).
- **Acceptance Criteria:**
  - Vague or incomplete requirements yield specific ambiguity items with severity levels and clarification questions; high-severity ambiguities set status to `clarification_needed`.

#### `FR-024` — Ambiguity Clarification & Resolution Tracking
- **Related Module:** Requirement Ambiguity Detection
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Product Owners to record stakeholder responses (`resolutionNote`) and mark individual `ambiguityFlags` as `resolved`, enabling transition from `clarification_needed` to `analyzed`/`approved`.
- **Acceptance Criteria:**
  - Resolving all high-severity flags updates the requirement's unresolved ambiguity count and allows approval.

---

### Module 9: Product Backlog Management (`EPIC-007`)

#### `FR-025` — Prioritized Product Backlog View and Filtering
- **Related Module:** Product Backlog Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Display all unscheduled User Stories (`sprintId: null`) ordered by `backlogOrder`, with filters for Epic, priority, status (`draft`, `ready`), source type, and readiness indicators (criteria present & no unresolved ambiguities).
- **Acceptance Criteria:**
  - Backlog displays readiness badges and accurately filters/sorts stories within the active project.

#### `FR-026` — Reorder Backlog Priority Rank
- **Related Module:** Product Backlog Management
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Product Owners to reorder Product Backlog stories (`PATCH /backlog/reorder`) to reflect current business priority.
- **Acceptance Criteria:**
  - Updated `backlogOrder` persists in MongoDB and survives page reload; Developers and Stakeholders cannot reorder the backlog.

#### `FR-027` — Bulk Assign Stories to Sprint
- **Related Module:** Product Backlog Management
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Product Owners to select one or more `ready` backlog stories and assign them to a `planned` or `active` Sprint in a single action.
- **Acceptance Criteria:**
  - Selected stories receive the target `sprintId` and transition from `ready` to `in_sprint`.

---

### Module 10: Sprint Planning (`EPIC-008`)

#### `FR-028` — Create and Configure Time-Boxed Sprints
- **Related Module:** Sprint Planning
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Product Owners / Project Owners to create and edit Sprints with name, sprint goal, start date, end date, and planned story-point capacity.
- **Acceptance Criteria:**
  - Validates `endDate > startDate` and positive numeric capacity; initializes Sprint with `status = 'planned'`.

#### `FR-029` — Sprint Capacity Planning & Scope Assignment
- **Related Module:** Sprint Planning
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Provide a Sprint Planning workspace showing Product Backlog vs. Sprint Backlog side by side with a live committed points vs. `capacityPoints` indicator (warning when overcommitted).
- **Acceptance Criteria:**
  - Moving stories into or out of a Sprint immediately recalculates committed story points and displays capacity warnings when `committed > capacity`.

#### `FR-030` — Start and Complete Sprint Lifecycle
- **Related Module:** Sprint Planning
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Product Owners to start a `planned` Sprint (enforcing at most one `active` Sprint per project) and complete an `active` Sprint (recording `committedPoints` and `completedPoints`, and returning unfinished stories to the Product Backlog).
- **Acceptance Criteria:**
  - Starting a second Sprint while one is `active` returns `409 Conflict`.
  - Completing a Sprint transitions its status to `completed` and resets `sprintId = null` (`status = 'ready'`) for stories not marked `done`.

---

### Module 11: Task Management (`EPIC-009`)

#### `FR-031` — Decompose Sprint Stories into Tasks
- **Related Module:** Task Management
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Developers and Product Owners to create granular engineering/testing tasks (`KEY-TSK-N`) linked to a `UserStory` (and optionally a specific `AcceptanceCriterion`), specifying title, description, task type (`frontend`, `backend`, `database`, `ai`, `testing`, `devops`, `documentation`, `other`), priority, and estimated hours.
- **Acceptance Criteria:**
  - Task creation generates a unique project code, links to the parent `UserStory` and `Sprint`, and records a `traceabilitylinks` edge.

#### `FR-032` — Update Task Details, Assignee, and Hours
- **Related Module:** Task Management
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Developers and Product Owners to assign/reassign tasks to project members, update remaining hours, and edit task descriptions.
- **Acceptance Criteria:**
  - Only members of the same project can be assigned to a task; updates persist immediately.

---

### Module 12: Kanban Board (`EPIC-009`)

#### `FR-033` — Active Sprint Kanban Board Visualization
- **Related Module:** Kanban Board
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Render the active Sprint's tasks organized across five workflow columns (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`), displaying task code, parent story badge, task type, assignee, and hours.
- **Acceptance Criteria:**
  - Board loads all tasks for the active Sprint grouped by column and displays a clear empty state when no Sprint is active.

#### `FR-034` — Task Status Transition and Board Filtering
- **Related Module:** Kanban Board
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Allow Developers, Product Owners, and Project Owners to transition tasks between columns (`PATCH /tasks/:taskId/status`) and filter the board by assignee, parent User Story, or task type.
- **Acceptance Criteria:**
  - Status change persists in MongoDB and updates parent story progress; Stakeholders are restricted from mutating task status (`403 Forbidden`).

---

### Module 13: Requirement Traceability (`EPIC-010`)

#### `FR-035` — Automated Traceability Link Creation
- **Related Module:** Requirement Traceability
- **Priority:** High | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Automatically record directed `traceabilitylinks` whenever AI proposals are approved (`Requirement -> Epic -> UserStory -> AcceptanceCriterion`) and whenever Tasks are created (`UserStory -> Task`).
- **Acceptance Criteria:**
  - Every AI-derived artifact and Sprint task has verifiable forward and backward links in `traceabilitylinks` without manual data entry.

#### `FR-036` — Requirement Traceability Matrix (RTM) & Gap Detection
- **Related Module:** Requirement Traceability
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Provide an interactive RTM view showing each Requirement's downstream Epics, Stories, Acceptance Criteria verification counts, and Tasks, plus automated coverage gap flags (uncovered requirements, untestable stories without criteria, and unbroken-down Sprint stories).
- **Acceptance Criteria:**
  - RTM accurately reports linked entities and highlights uncovered requirements or stories missing Acceptance Criteria.

#### `FR-037` — Downstream Impact Flagging on Requirement Revision
- **Related Module:** Requirement Traceability
- **Priority:** Low | **MoSCoW:** Could Have | **Scope:** Future Scope
- **Description:** Automatically flag linked downstream Epics and User Stories with `needsImpactReview = true` whenever a parent Requirement's `rawText` is modified or new ambiguities are introduced post-approval.
- **Acceptance Criteria:**
  - Editing an approved Requirement sets `needsImpactReview` on all descendant stories and displays a visual alert badge.

---

### Module 14: Stakeholder Feedback (`EPIC-011`)

#### `FR-038` — Submit Stakeholder Feedback
- **Related Module:** Stakeholder Feedback
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Stakeholders (and any project member) to submit feedback categorized as `approval`, `change_request`, `clarification`, `concern`, or `praise`, linked to a Requirement, Epic, User Story, Sprint, or general project level.
- **Acceptance Criteria:**
  - Submitted feedback persists with `status = 'open'`, `submittedBy`, and target artifact reference.

#### `FR-039` — Triage and Resolve Stakeholder Feedback
- **Related Module:** Stakeholder Feedback
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Allow Product Owners / Project Owners to triage feedback (`open`, `under_review`, `accepted`, `declined`, `resolved`) and record a `resolutionNote`.
- **Acceptance Criteria:**
  - Triage updates `status`, `triagedBy`, and `resolutionNote`; Developers and Stakeholders receive `403` if attempting to triage.

#### `FR-040` — Convert Accepted Feedback into Requirement or Story
- **Related Module:** Stakeholder Feedback
- **Priority:** Low | **MoSCoW:** Could Have | **Scope:** Future Scope
- **Description:** Provide a one-click action for Product Owners to convert an `accepted` `change_request` feedback item into a new `Requirement` or `UserStory` linked back via `traceabilitylinks`.
- **Acceptance Criteria:**
  - Conversion creates the target artifact, sets `convertedRequirementId`, and links the feedback item.

---

### Module 15: Dashboard and Analytics (`EPIC-012`)

#### `FR-041` — Project Overview KPI Dashboard
- **Related Module:** Dashboard and Analytics
- **Priority:** Medium | **MoSCoW:** Must Have | **Scope:** MVP
- **Description:** Display real-time project summary KPIs tailored by role: total requirements by status, unresolved ambiguity count, Product Backlog readiness count, active Sprint completion percentage, open tasks by status, and open stakeholder feedback count.
- **Acceptance Criteria:**
  - Dashboard aggregates live MongoDB counts for the active project and renders cleanly even for newly created empty projects.

#### `FR-042` — Sprint Progress & Epic Completion Tracking
- **Related Module:** Dashboard and Analytics
- **Priority:** Medium | **MoSCoW:** Should Have | **Scope:** MVP
- **Description:** Visualize active Sprint task/story completion progress and per-Epic completion progress bars on the Dashboard and Epic views.
- **Acceptance Criteria:**
  - Progress percentages dynamically reflect completed tasks/stories over total committed scope.

#### `FR-043` — Multi-Sprint Velocity & Burndown Trend Charts
- **Related Module:** Dashboard and Analytics
- **Priority:** Low | **MoSCoW:** Could Have | **Scope:** Future Scope
- **Description:** Render historical committed vs. completed story point velocity charts across completed Sprints and daily Sprint burndown charts.
- **Acceptance Criteria:**
  - Displays accurate velocity series across 2+ completed Sprints.

#### `FR-044` — Export Requirements & RTM Report (CSV/PDF)
- **Related Module:** Dashboard and Analytics
- **Priority:** Low | **MoSCoW:** Won't Have for MVP | **Scope:** Future Scope
- **Description:** Allow Product Owners and Project Owners to download the Requirement Traceability Matrix and Product Backlog as CSV or formatted PDF documentation.
- **Acceptance Criteria:**
  - Generates downloadable file matching current project filters.

#### `FR-045` — Custom Project Roles & Permission Override UI
- **Related Module:** Authentication and Authorization
- **Priority:** Low | **MoSCoW:** Won't Have for MVP | **Scope:** Future Scope
- **Description:** Provide a UI for Project Owners to define custom roles or toggle per-member `allow`/`deny` permission overrides on `projectmembers`.
- **Acceptance Criteria:**
  - Overrides update `projectmembers.customPermissions` and take effect immediately on API authorization.
