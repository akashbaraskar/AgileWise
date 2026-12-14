# AgileWise — Database Design (MongoDB Atlas + Mongoose)

## 1. Design Philosophy

AgileWise stores data in **MongoDB Atlas** using **Mongoose ODM**. The data model balances document-oriented convenience (embedding localized lists like tags or ambiguity items inside a parent document) with normalized references and a dedicated **Traceability Links** collection to support multi-hop requirement traceability, impact analysis, and efficient project-scoped queries.

### Core Modeling Rules
1. **Multi-Project Isolation:** Every domain document includes `projectId` (`ObjectId` ref `Project`) as the leading key in compound indexes.
2. **Auditability:** All collections enable `{ timestamps: true }` (`createdAt`, `updatedAt`) and track `createdBy` / `updatedBy` where relevant.
3. **Human-Readable Keys:** Projects define a short `key` (e.g., `AGW`) so requirements, epics, stories, and tasks receive human-friendly codes (`AGW-REQ-12`, `AGW-US-45`, `AGW-TSK-108`) alongside MongoDB `_id`.
4. **Traceability as First-Class Data:** While direct foreign keys (`epicId`, `storyId`, `sprintId`) accelerate common CRUD queries, `traceabilityLinks` provides a uniform graph for `Requirement <-> Epic <-> UserStory <-> AcceptanceCriteria <-> Task <-> Feedback`.

---

## 2. Collection Overview (12 Collections)

| # | Collection | Purpose |
| :---: | :--- | :--- |
| 1 | `users` | Registered platform accounts and authentication credentials |
| 2 | `projects` | Software projects, prefixes, counters, and lifecycle state |
| 3 | `projectmembers` | Per-project user membership, role, and extensible permission overrides |
| 4 | `requirements` | Unstructured stakeholder inputs, classification, and review status |
| 5 | `aianalyses` | Immutable audit log of Gemini API runs and draft AI proposals |
| 6 | `epics` | High-level capability groupings linked to requirements and stories |
| 7 | `userstories` | Backlog/Sprint user stories with points, priority, and backlog rank |
| 8 | `acceptancecriteria` | Testable *Given/When/Then* criteria linked to each User Story |
| 9 | `sprints` | Time-boxed iteration plans, goals, capacity, and velocity snapshots |
| 10 | `tasks` | Engineering/QA tasks executed on the Kanban board |
| 11 | `traceabilitylinks` | Directed graph edges enabling end-to-end RTM and orphan detection |
| 12 | `feedbacks` | Stakeholder feedback, triage state, and conversion references |

*(Optional/Sprint 6 Enhancement: `activitylogs` for time-series burndown/event auditing, or derived snapshots stored on sprint completion.)*

---

## 3. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PROJECT_MEMBERS : "belongs to"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    PROJECTS ||--o{ REQUIREMENTS : "contains"
    PROJECTS ||--o{ EPICS : "contains"
    PROJECTS ||--o{ USER_STORIES : "contains"
    PROJECTS ||--o{ SPRINTS : "contains"
    PROJECTS ||--o{ TASKS : "contains"
    PROJECTS ||--o{ FEEDBACKS : "contains"

    REQUIREMENTS ||--o{ AI_ANALYSES : "analyzed by"
    EPICS ||--o{ USER_STORIES : "groups"
    USER_STORIES ||--o{ ACCEPTANCE_CRITERIA : "verified by"
    SPRINTS ||--o{ USER_STORIES : "schedules"
    USER_STORIES ||--o{ TASKS : "decomposed into"
    SPRINTS ||--o{ TASKS : "tracks"
    PROJECTS ||--o{ TRACEABILITY_LINKS : "traces"
```

---

## 4. Collection Schemas & Indexes

### 4.1 `users`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `name` | String | Required, trimmed, 2–80 chars |
| `email` | String | Required, unique, lowercase, validated email |
| `passwordHash` | String | Required (`select: false` by default), `bcryptjs` hash |
| `defaultRole` | String | Enum: `['project_owner', 'product_owner', 'developer', 'stakeholder']`, default `'stakeholder'` |
| `avatarUrl` | String | Optional |
| `isActive` | Boolean | Default `true` |
| `lastLoginAt` | Date | Optional |

**Indexes:** `{ email: 1 }` (unique).

---

### 4.2 `projects`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `name` | String | Required, 3–120 chars |
| `key` | String | Required, uppercase 2–10 alphanumeric chars (e.g., `AGW`), unique |
| `description` | String | Optional, max 2000 chars |
| `status` | String | Enum: `['active', 'on_hold', 'archived']`, default `'active'` |
| `ownerId` | ObjectId | Ref `User`, required |
| `counters` | Object | `{ requirement: Number, epic: Number, story: Number, task: Number }` for sequential keys |
| `settings` | Object | `{ defaultSprintLengthDays: 14, storyPointScale: [1,2,3,5,8,13,21] }` |

**Indexes:** `{ key: 1 }` (unique), `{ ownerId: 1, status: 1 }`.

---

### 4.3 `projectmembers`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `userId` | ObjectId | Ref `User`, required |
| `role` | String | Enum: `['project_owner', 'product_owner', 'developer', 'stakeholder']`, required |
| `customPermissions` | Object | `{ allow: [String], deny: [String] }` for extensible future RBAC |
| `invitedBy` | ObjectId | Ref `User` |
| `joinedAt` | Date | Default `Date.now` |

**Indexes:** `{ projectId: 1, userId: 1 }` (unique), `{ userId: 1 }`.

---

### 4.4 `requirements`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `code` | String | Auto-generated (e.g., `AGW-REQ-1`), unique per project |
| `title` | String | Required, max 200 chars |
| `rawText` | String | Required, unstructured stakeholder input |
| `sourceType` | String | Enum: `['stakeholder_form', 'meeting_notes', 'email', 'interview', 'document', 'other']` |
| `requirementType` | String | Enum: `['unclassified', 'functional', 'non_functional', 'mixed']`, default `'unclassified'` |
| `nfrCategories` | [String] | e.g., `['security', 'performance', 'usability', 'reliability']` |
| `suggestedPriority` | String | Enum: `['must', 'should', 'could', 'wont', 'unset']`, default `'unset'` |
| `status` | String | Enum: `['submitted', 'analyzing', 'analyzed', 'clarification_needed', 'approved', 'rejected', 'implemented']` |
| `ambiguityFlags` | [Object] | `[{ issue, severity, clarificationQuestion, resolved, resolutionNote }]` |
| `completenessScore` | Number | `0–100` populated after AI analysis |
| `latestAnalysisId` | ObjectId | Ref `AiAnalysis` |
| `submittedBy` | ObjectId | Ref `User`, required |
| `reviewedBy` | ObjectId | Ref `User` |

**Indexes:** `{ projectId: 1, code: 1 }` (unique), `{ projectId: 1, status: 1, createdAt: -1 }`, text index on `{ title: 'text', rawText: 'text' }`.

---

### 4.5 `aianalyses`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `requirementId` | ObjectId | Ref `Requirement`, required |
| `triggeredBy` | ObjectId | Ref `User`, required |
| `modelName` | String | e.g., `gemini-2.5-flash` |
| `status` | String | Enum: `['pending', 'completed', 'failed', 'partially_approved', 'approved']` |
| `latencyMs` | Number | Execution duration in milliseconds |
| `tokenUsage` | Object | `{ promptTokens, outputTokens, totalTokens }` |
| `parsedOutput` | Mixed | Validated structured JSON (classification, ambiguities, proposedEpics, proposedStories, acceptanceCriteria) |
| `approvalSummary` | Object | `{ approvedAt, approvedBy, createdEpicIds: [], createdStoryIds: [] }` |
| `errorMessage` | String | Present only if `status === 'failed'` |

**Indexes:** `{ projectId: 1, requirementId: 1, createdAt: -1 }`.

---

### 4.6 `epics`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `code` | String | e.g., `AGW-EP-1` |
| `title` | String | Required, max 180 chars |
| `description` | String | Detailed business scope |
| `businessValue` | String | Value statement |
| `priority` | String | Enum: `['critical', 'high', 'medium', 'low']`, default `'medium'` |
| `status` | String | Enum: `['backlog', 'in_progress', 'completed', 'archived']`, default `'backlog'` |
| `sourceType` | String | Enum: `['manual', 'ai_generated']`, default `'manual'` |
| `sourceRequirementId` | ObjectId | Ref `Requirement` (optional) |
| `createdBy` | ObjectId | Ref `User`, required |

**Indexes:** `{ projectId: 1, code: 1 }` (unique), `{ projectId: 1, status: 1 }`.

---

### 4.7 `userstories`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `epicId` | ObjectId | Ref `Epic`, optional |
| `sprintId` | ObjectId | Ref `Sprint`, `null` when in Product Backlog |
| `sourceRequirementId` | ObjectId | Ref `Requirement`, optional |
| `code` | String | e.g., `AGW-US-14` |
| `title` | String | Short summary, required |
| `asA` | String | User persona (e.g., *"Product Owner"*) |
| `iWant` | String | Desired capability |
| `soThat` | String | Business benefit |
| `storyPoints` | Number | Nullable Fibonacci point estimate |
| `priority` | String | Enum: `['critical', 'high', 'medium', 'low']`, default `'medium'` |
| `backlogOrder` | Number | Float/integer rank for backlog ordering |
| `status` | String | Enum: `['draft', 'ready', 'in_sprint', 'in_progress', 'in_review', 'done']`, default `'draft'` |
| `sourceType` | String | Enum: `['manual', 'ai_generated', 'feedback_converted']` |
| `needsImpactReview` | Boolean | Flagged `true` if linked requirement changed or became ambiguous |
| `assigneeId` | ObjectId | Ref `User`, optional |
| `createdBy` | ObjectId | Ref `User`, required |

**Indexes:** `{ projectId: 1, code: 1 }` (unique), `{ projectId: 1, sprintId: 1, backlogOrder: 1 }`, `{ projectId: 1, epicId: 1, status: 1 }`.

---

### 4.8 `acceptancecriteria`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `userStoryId` | ObjectId | Ref `UserStory`, required |
| `order` | Number | Display order within story |
| `format` | String | Enum: `['gwt', 'checklist']`, default `'gwt'` |
| `given` | String | Precondition (when `format === 'gwt'`) |
| `when` | String | Action/Trigger |
| `then` | String | Expected outcome |
| `statement` | String | Single-line fallback/summary |
| `status` | String | Enum: `['pending', 'met', 'failed']`, default `'pending'` |
| `verifiedBy` | ObjectId | Ref `User`, optional |
| `verifiedAt` | Date | Optional |

**Indexes:** `{ projectId: 1, userStoryId: 1, order: 1 }`.

---

### 4.9 `sprints`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `name` | String | e.g., `Sprint 1` |
| `goal` | String | Sprint objective statement |
| `status` | String | Enum: `['planned', 'active', 'completed', 'cancelled']`, default `'planned'` |
| `startDate` | Date | Required |
| `endDate` | Date | Required, validated `endDate > startDate` |
| `capacityPoints` | Number | Planned story point capacity |
| `committedPoints` | Number | Snapshot at sprint start |
| `completedPoints` | Number | Recorded upon completion |
| `createdBy` | ObjectId | Ref `User`, required |

**Indexes:** `{ projectId: 1, status: 1 }`, `{ projectId: 1, startDate: -1 }`.

---

### 4.10 `tasks`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `sprintId` | ObjectId | Ref `Sprint`, optional |
| `userStoryId` | ObjectId | Ref `UserStory`, required |
| `acceptanceCriterionId` | ObjectId | Ref `AcceptanceCriterion`, optional |
| `code` | String | e.g., `AGW-TSK-32` |
| `title` | String | Required |
| `description` | String | Optional |
| `taskType` | String | Enum: `['frontend', 'backend', 'database', 'ai', 'testing', 'devops', 'documentation', 'other']` |
| `status` | String | Enum: `['todo', 'in_progress', 'in_review', 'blocked', 'done']`, default `'todo'` |
| `priority` | String | Enum: `['high', 'medium', 'low']`, default `'medium'` |
| `estimatedHours` | Number | Default `0` |
| `remainingHours` | Number | Default `0` |
| `boardOrder` | Number | Position within Kanban column |
| `assigneeId` | ObjectId | Ref `User`, optional |
| `createdBy` | ObjectId | Ref `User`, required |

**Indexes:** `{ projectId: 1, code: 1 }` (unique), `{ projectId: 1, sprintId: 1, status: 1, boardOrder: 1 }`, `{ userStoryId: 1 }`.

---

### 4.11 `traceabilitylinks`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `sourceType` | String | Enum: `['requirement', 'epic', 'user_story', 'acceptance_criterion', 'task', 'feedback']` |
| `sourceId` | ObjectId | Required |
| `targetType` | String | Enum: `['requirement', 'epic', 'user_story', 'acceptance_criterion', 'task', 'feedback']` |
| `targetId` | ObjectId | Required |
| `linkType` | String | Enum: `['derives', 'decomposes_to', 'verified_by', 'implemented_by', 'relates_to', 'feedback_on']` |
| `createdBy` | ObjectId | Ref `User`, required |

**Indexes:**
- `{ projectId: 1, sourceType: 1, sourceId: 1, targetType: 1, targetId: 1, linkType: 1 }` (unique)
- `{ projectId: 1, targetType: 1, targetId: 1 }` (for reverse impact traversal)

---

### 4.12 `feedbacks`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | ObjectId | Primary key |
| `projectId` | ObjectId | Ref `Project`, required |
| `targetType` | String | Enum: `['requirement', 'epic', 'user_story', 'sprint', 'general']` |
| `targetId` | ObjectId | Optional when `targetType === 'general'` |
| `category` | String | Enum: `['approval', 'change_request', 'clarification', 'concern', 'praise']` |
| `comment` | String | Required |
| `status` | String | Enum: `['open', 'under_review', 'accepted', 'declined', 'resolved']`, default `'open'` |
| `resolutionNote` | String | Added during PO triage |
| `convertedRequirementId` | ObjectId | Ref `Requirement`, if converted to new requirement |
| `submittedBy` | ObjectId | Ref `User`, required |
| `triagedBy` | ObjectId | Ref `User` |

**Indexes:** `{ projectId: 1, status: 1, createdAt: -1 }`, `{ projectId: 1, targetType: 1, targetId: 1 }`.

---

## 5. End-to-End Traceability & Coverage Rules

1. **Forward Traceability:** Starting from any `Requirement`, traverse `traceabilityLinks` (`derives` -> `Epic`/`UserStory` -> `verified_by` -> `AcceptanceCriteria` -> `implemented_by` -> `Task`) to confirm complete delivery coverage.
2. **Backward Traceability:** Starting from any `Task` or `UserStory`, walk backward to verify which stakeholder requirement motivated the engineering work (preventing scope creep).
3. **Orphan & Gap Detection Queries:**
   - Requirements with zero linked Epics or User Stories (`Uncovered Requirements`).
   - User Stories with zero Acceptance Criteria (`Untestable Stories`).
   - Active Sprint User Stories with zero Tasks (`Unbroken-down Stories`).
   - Requirements flagged `clarification_needed` that have active downstream Stories (`At-Risk Scope`).

---

## 6. Phase 7 Additions — Product Backlog & Prioritization Collections

Phase 7 extends the live Mongoose schema with two dedicated collections while preserving all existing collections:

1. **`backlogitems` (`server/models/BacklogItem.js`)**:
   - Links 1-to-1 with an approved `UserStory` (`{ projectId: 1, userStoryId: 1 }` unique index) and assigns sequential project codes (`KEY-BL-N` via `Project.counters.backlogItem`).
   - Stores MoSCoW `priority` (`must`, `should`, `could`, `wont`), `aiRecommendedPriority`, `priorityRationale`, `businessValueScore` (1–100), Fibonacci `estimatedStoryPoints` (`1, 2, 3, 5, 8, 13, 21`), `complexityLevel`, `estimationRationale`, `technicalRisks`, `estimationAssumptions`, `needsDecomposition`, `implementationOrder`, `mvpClassification` (`mvp`, `post_mvp`, `future_scope`), `mvpRationale`, `recommendedTeamRole`, validated `dependencies` (`prerequisiteStoryId`, `dependencyType`, `reason`), `manualOverrides`, `needsReview`, and `approvalStatus`.
2. **`productbacklogs` (`server/models/ProductBacklog.js`)**:
   - One document per project (`{ projectId: 1 }` unique index) storing `mvpScopeSummary` (`mvpObjectives`, `essentialFeatures`, `optionalFeatures`, `deferredFeatures`, `majorMvpRisks`, `reviewed`), `dependencyHealth` (`hasCircularDependencies`, `circularDependencyWarnings`), `latestAnalysis` (AI Backlog Analysis health score, summary, and advisory recommendations), and Sprint Planning readiness (`workflowStatus`, `sprintPlanningReady`, `completedAt`, `completedBy`).

---

## 7. Phase 8 Additions — Sprint Planning & Task Allocation Collections

Phase 8 extends the live Mongoose schema with five dedicated collections while preserving all existing collections:

1. **`sprintplans` (`server/models/SprintPlan.js`)**: Project-scoped (`{ projectId: 1 }` unique) sprint configuration (`totalSprints`, `sprintDurationWeeks`, `estimatedProjectDuration`, `suggestedSprintCapacityPoints`, nullable `projectStartDate`, `testingStrategy`, `releaseMilestones`, `majorRisks`, `planningAssumptions`, `oversizedStoriesFlagged`, `unplannedBacklogSummary`, `latestAnalysis`, `approvalStatus`, `kanbanReady`).
2. **`teamcapacities` (`server/models/TeamCapacity.js`)**: Project-scoped (`{ projectId: 1 }` unique) working days/hours, ceremony/buffer %, provisional velocity assumptions (separate from hour capacity), and per-role `allocationPercent` + `availableDevHoursPerSprint`.
3. **`sprints` (`server/models/Sprint.js`)**: Unique `{ projectId: 1, sprintNumber: 1 }` and `{ projectId: 1, code: 1 }` (`KEY-SPR-N`), assigned approved stories, story points & hour capacity/workload, relative window or dates, separate `approvalStatus` and `executionStatus` (`planned`, `active`, `completed`, `cancelled`), and `capacityWarningsReviewed`.
4. **`tasks` (`server/models/Task.js`)**: Unique `{ projectId: 1, code: 1 }` (`KEY-TSK-N`), linked to nullable `Sprint` (allows returning incomplete tasks to backlog), `UserStory`, `BacklogItem`, `Epic`, and `AcceptanceCriteria`, with `category`, `requiredSkills`, `recommendedTeamRole`, nullable `assigneeId` (strictly validated against `ProjectMember`), `estimatedHours`, `actualHours`, `startedAt`, `completedAt`, `isBlocked`, `blockerCount`, `reviewStatus`, `testingStatus`, `lastReturnReason`, cycle-checked `dependencies`, `expectedDeliverables`, `definitionOfDone`, `approvalStatus`, and `executionStatus` (`todo`, `in_progress`, `in_review`, `testing`, `blocked`, `done`).
5. **`taskallocations` (`server/models/TaskAllocation.js`)**: Unique `{ projectId: 1, taskId: 1 }` tracking AI-recommended role/member allocations, `assignmentRationale`, `workloadImpact`, and approval status.

---

## 8. Phase 9 Additions — Kanban Execution, QA Verification & Sprint Review Collections

Phase 9 extends existing schemas (`Task`, `AcceptanceCriteria.verificationStatus`, `UserStory.executionStatus`, `Sprint.completionSnapshot`) and adds six dedicated collections:

1. **`taskcomments` (`server/models/TaskComment.js`)**: Task-scoped comments (`comment`, `review_feedback`, `testing_note`, `blocker_note`) authored by project members.
2. **`taskactivities` (`server/models/TaskActivity.js`)**: Immutable append-only audit log of status changes, reordering, assignments, effort logs, blocker events, review/testing outcomes, and sprint carryovers.
3. **`taskblockers` (`server/models/TaskBlocker.js`)**: Open/resolved blockers (`severity`, `category`, `reportedBy`, `resolvedBy`, `resolutionNotes`) synced cleanly to `Task.isBlocked`.
4. **`sprintanalyses` (`server/models/SprintAnalysis.js`)**: Persisted Gemini Sprint Progress Health analyses (`on_track`, `at_risk`, `critical`), health score, bottlenecks, at-risk tasks, and actionable recommendations.
5. **`taskreallocationrecommendations` (`server/models/TaskReallocationRecommendation.js`)**: Pending/approved/rejected/stale human-gated AI task reassignment suggestions validated against real `ProjectMember` capacity.
6. **`sprintreviews` (`server/models/SprintReview.js`)**: Project/sprint-unique AI Sprint Review & Retrospective reports (`goalAssessment`, `achievements`, `incompleteWorkSummary`, `carryoverRecommendations`, `retrospectiveInsights`) and embedded `developerFeedback`.

---

## 9. Phase 10 Additions — Analytics Snapshots, AI Insights, Risks, Feedback & Reports Collections

1. **`analyticssnapshots` (`server/models/AnalyticsSnapshot.js`)**: Date-keyed (`snapshotDate` `YYYY-MM-DD` in `project.settings.timezone`) project and sprint snapshots storing story points, task counts, blockers, overdue counts, capacity, effort, and scope delta with unique index `{ projectId: 1, sprintId: 1, snapshotDate: 1 }`.
2. **`projectanalyses` (`server/models/ProjectAnalysis.js`)**: Persists AI Project Health explanations, risk/bottleneck/coverage diagnostics, delivery forecast narrative/uncertainty, and human-reviewable `advisory`/`approved`/`dismissed` recommendations.
3. **`projectrisks` (`server/models/ProjectRisk.js`)**: Project-unique codes (`KEY-RSK-N`), categories, severity, likelihood, sprint/task/owner references, statuses (`open`, `monitoring`, `mitigating`, `resolved`, `accepted`), and `isAiSuggestionPendingReview`.
4. **`stakeholderfeedbacks` (`server/models/StakeholderFeedback.js`)**: Project-unique codes (`KEY-FBK-N`), categorized stakeholder/team feedback (`feature_request`, `bug_report`, `improvement`, `requirement_clarification`, `general_feedback`), triage status, and advisory `aiTriage` mapping.
5. **`projectreports` (`server/models/ProjectReport.js`)**: Immutable historical report snapshots (`project_status`, `sprint_performance`, `team_workload`, `requirement_coverage`, `risk_assessment`, `sprint_review`, `ai_project_analysis`) preserving reporting period and metrics.
