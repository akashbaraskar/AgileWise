# AgileWise — Product Epics

## 1. Overview

AgileWise organizes product capabilities into **12 Epics** (`EPIC-001` through `EPIC-012`). No additional Epics are needed for MVP; all 45 Functional Requirements map cleanly to these 12 Epics without duplication.

---

## 2. Epic Specifications

### `EPIC-001` — User Authentication and Authorization
- **Description:** Provide secure account registration, JWT authentication, profile management, and extensible capability-based Role-Based Access Control (`project_owner`, `product_owner`, `developer`, `stakeholder`) across backend endpoints and frontend routes.
- **Business Value:** Protects sensitive stakeholder requirements and ensures users only perform actions authorized for their project role.
- **Priority:** High (**MoSCoW:** Must Have — MVP; `FR-045` custom role UI deferred to Future Scope)
- **Related Functional Requirements:** `FR-001`, `FR-002`, `FR-003`, `FR-004`, `FR-045`
- **Completion Criteria:** Users can register, log in, manage profiles/passwords, and all API routes enforce `authenticate` + `authorize(permission)` with automated RBAC test coverage.

---

### `EPIC-002` — Project Management
- **Description:** Enable teams to create isolated software projects with unique key prefixes, manage project lifecycle status (`active`, `on_hold`, `archived`), invite registered users, and assign/update project roles.
- **Business Value:** Enables multi-project isolation so organizations or teams can manage multiple initiatives cleanly inside one AgileWise instance.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-005`, `FR-006`, `FR-007`
- **Completion Criteria:** Project Owners can create, edit, and archive projects, switch active projects in the UI, and invite/manage members without leaking data across project boundaries.

---

### `EPIC-003` — Requirement Management
- **Description:** Provide structured intake and lifecycle management for unstructured stakeholder requirements (`submitted`, `analyzing`, `analyzed`, `clarification_needed`, `approved`, `rejected`, `implemented`) with source context tagging, unique project codes (`KEY-REQ-N`), search, and filtering.
- **Business Value:** Gives stakeholders and product teams a single source of truth for raw business needs instead of losing requests across emails and meeting notes.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-008`, `FR-009`, `FR-010`, `FR-011`
- **Completion Criteria:** Stakeholders and POs can submit, search, filter, edit, transition statuses, and safely archive/delete unlinked draft requirements.

---

### `EPIC-004` — AI Requirement Analysis
- **Description:** Integrate the Google Gemini API strictly on the Express backend to analyze raw requirements: classify Functional vs. Non-Functional requirements, detect ambiguities/contradictions/gaps with a completeness score, suggest MoSCoW priorities, track clarification resolutions, and log immutable AI execution records.
- **Business Value:** Dramatically reduces manual business analysis effort and catches incomplete or ambiguous requirements before engineering effort is committed.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-012`, `FR-013`, `FR-014`, `FR-015`, `FR-023`, `FR-024`
- **Completion Criteria:** Backend Gemini calls validate output against strict JSON schemas, persist `aianalyses` audit logs, handle failures without stuck states, and surface ambiguities and classifications cleanly in the UI.

---

### `EPIC-005` — Epic and User Story Generation
- **Description:** Generate candidate Epics and *As a / I want / So that* User Stories from AI requirement analyses, support human-in-the-loop review/editing/approval into the live backlog, and provide manual CRUD and story-point estimation for Epics and User Stories.
- **Business Value:** Accelerates backlog creation while preserving Product Owner authority over every item committed to engineering.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-016`, `FR-017`, `FR-018`, `FR-019`, `FR-020`
- **Completion Criteria:** POs can review, edit, and selectively promote AI-proposed Epics/Stories into `epics`/`userstories`, and manually create, edit, estimate, and track Epics and Stories.

---

### `EPIC-006` — Acceptance Criteria Generation
- **Description:** Generate testable *Given / When / Then* Acceptance Criteria alongside AI-proposed User Stories, and allow teams to add, edit, reorder, delete, and verify individual criteria (`pending`, `met`, `failed`).
- **Business Value:** Guarantees every story entering a Sprint has clear, verifiable completion conditions understood by POs, BAs, and Developers.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-021`, `FR-022`
- **Completion Criteria:** Every AI-proposed story generates structured GWT criteria, and live stories support full Acceptance Criteria CRUD and verification tracking.

---

### `EPIC-007` — Product Backlog Management
- **Description:** Provide a prioritized, filterable Product Backlog view displaying unscheduled User Stories, readiness indicators (criteria present & ambiguities resolved), drag/rank reordering, and bulk assignment of ready stories into Sprints.
- **Business Value:** Keeps the Product Backlog ordered by business value and ensures only well-refined, ready stories enter Sprint Planning.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-025`, `FR-026`, `FR-027`
- **Completion Criteria:** POs can filter, inspect readiness badges, persistently reorder backlog items, and bulk-assign ready stories to a target Sprint.

---

### `EPIC-008` — Sprint Planning
- **Description:** Support time-boxed Sprint creation, Sprint goals, capacity planning (committed vs. capacity story points), single-active-sprint lifecycle enforcement, and Sprint completion with unfinished story rollover back to the Product Backlog.
- **Business Value:** Enables predictable iterative delivery with realistic scope commitments and clean sprint-to-sprint transitions.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-028`, `FR-029`, `FR-030`
- **Completion Criteria:** POs can create planned Sprints, balance committed points against capacity, start one active Sprint per project, and complete Sprints cleanly.

---

### `EPIC-009` — Task and Kanban Management
- **Description:** Enable decomposition of Sprint User Stories into granular engineering/QA tasks (`KEY-TSK-N`) with assignee and hour tracking, plus an interactive five-column Kanban Board (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`) with filtering.
- **Business Value:** Gives Developers and Product Owners daily visibility into Sprint execution, blockers, and task ownership.
- **Priority:** High (**MoSCoW:** Must Have — MVP)
- **Related Functional Requirements:** `FR-031`, `FR-032`, `FR-033`, `FR-034`
- **Completion Criteria:** Developers and POs can break Sprint stories into tasks, assign members, filter the Kanban board, and transition task statuses with RBAC enforcement.

---

### `EPIC-010` — Requirement Traceability
- **Description:** Automatically record bi-directional `traceabilitylinks` across `Requirement -> Epic -> UserStory -> AcceptanceCriterion -> Task`, render an interactive Requirement Traceability Matrix (RTM), and flag coverage/orphan gaps. *(Future Scope adds automated downstream impact alerts on requirement edits).*
- **Business Value:** Prevents scope creep and orphaned requirements by proving how every task connects back to an approved stakeholder requirement.
- **Priority:** Medium (**MoSCoW:** Must/Should Have — MVP; `FR-037` Could Have — Future Scope)
- **Related Functional Requirements:** `FR-035`, `FR-036`, `FR-037`
- **Completion Criteria:** AI approvals and Task creations generate `traceabilitylinks` automatically, and the RTM view surfaces end-to-end chains plus uncovered requirement and untestable story gaps.

---

### `EPIC-011` — Stakeholder Feedback
- **Description:** Enable Stakeholders and project members to submit structured feedback linked to Requirements, Epics, Stories, or Sprints, and allow Product Owners to triage and resolve feedback items. *(Future Scope adds one-click conversion into new Requirements/Stories).*
- **Business Value:** Keeps stakeholder review structured, auditable, and directly tied to product artifacts.
- **Priority:** Medium (**MoSCoW:** Should Have — MVP; `FR-040` Could Have — Future Scope)
- **Related Functional Requirements:** `FR-038`, `FR-039`, `FR-040`
- **Completion Criteria:** Stakeholders can submit categorized feedback on artifacts and POs can triage and resolve items with resolution notes.

---

### `EPIC-012` — Dashboard and Analytics
- **Description:** Deliver a role-tailored Project Overview KPI Dashboard and active Sprint/Epic progress tracking. *(Future Scope adds multi-sprint velocity/burndown trend charts and CSV/PDF report exports).*
- **Business Value:** Provides immediate situational awareness on requirement readiness, Sprint progress, and open stakeholder items without manual status reporting.
- **Priority:** Medium (**MoSCoW:** Must/Should Have — MVP; `FR-043`, `FR-044` Future Scope)
- **Related Functional Requirements:** `FR-041`, `FR-042`, `FR-043`, `FR-044`
- **Completion Criteria:** Dashboard renders accurate project KPIs, Sprint completion progress, and Epic progress bars across active projects.
