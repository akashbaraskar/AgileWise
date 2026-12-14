# AgileWise — Project Overview & Software Requirement Specification (SRS)

## 1. Executive Summary

**AgileWise** is an AI-Assisted Agile Requirement Engineering Platform built on the MERN stack (MongoDB Atlas, Express.js, React.js, Node.js) with backend-orchestrated **Google Gemini API** intelligence.

In real-world software delivery, stakeholder requirements frequently arrive as unstructured, ambiguous, or contradictory prose—meeting notes, emails, transcripts, and feature wishlists. Translating those raw inputs into clean, prioritized, testable Agile artifacts (Epics, User Stories, Acceptance Criteria, and Sprint Tasks) while preserving end-to-end traceability is slow and error-prone.

AgileWise closes this gap by providing a unified workspace where teams can capture raw requirements, analyze them with AI to uncover ambiguities and functional/non-functional classifications, decompose them into structured backlog items with human-in-the-loop approval, plan sprints, execute tasks on a Kanban board, collect stakeholder feedback, and track live traceability and delivery analytics.

---

## 2. Project Objectives

1. **Ingest Unstructured Inputs:** Allow stakeholders and product teams to submit raw, free-form requirements (text, problem statements, meeting excerpts).
2. **AI-Powered Requirement Analysis:** Use the Google Gemini API on the backend to classify requirements (Functional vs. Non-Functional), detect ambiguity or missing details, and suggest priorities.
3. **Structured Agile Decomposition:** Generate structured Epics, User Stories (in *As a / I want / So that* format), and testable Acceptance Criteria (*Given / When / Then*).
4. **Human-in-the-Loop Governance:** Ensure all AI outputs enter a reviewable draft/proposed state before Product Owners approve them into the Product Backlog.
5. **Backlog & Sprint Execution:** Provide prioritization, story-point sizing, Sprint Planning, Task breakdown, and a Kanban execution board.
6. **End-to-End Traceability:** Maintain bi-directional links from raw Stakeholder Requirement -> Epic -> User Story -> Acceptance Criteria -> Task -> Feedback.
7. **Continuous Stakeholder Alignment:** Enable Stakeholders to review artifacts, leave targeted feedback, and monitor progress without disrupting engineering execution.
8. **Actionable Analytics:** Surface sprint velocity, burndown/progress metrics, requirement coverage, and AI analysis quality insights.

---

## 3. Target User Roles & Personas

AgileWise initially supports four core roles, designed atop a role-and-permission authorization model so custom roles and granular project permissions can be introduced later without schema rewrites.

| Role | Scope | Primary Responsibilities |
| :--- | :--- | :--- |
| **Project Owner** | Organization / Project Admin | Creates projects, manages project settings, invites/removes members, assigns project roles, oversees project health and governance. |
| **Product Owner** | Product & Backlog Owner | Reviews raw requirements, triggers AI analysis, edits/approves Epics, User Stories, and Acceptance Criteria, prioritizes the Product Backlog, plans Sprints, and triages stakeholder feedback. |
| **Developer** | Engineering Execution | Views approved stories and acceptance criteria, breaks stories into technical tasks, updates task statuses on the Kanban board, logs progress/blockers, and flags requirement gaps. |
| **Stakeholder** | Business / Client Reviewer | Submits raw unstructured requirements, tracks status of submitted requirements, reviews generated stories/demos, and submits structured feedback. |

### Initial Role-Permission Matrix

| Capability | Project Owner | Product Owner | Developer | Stakeholder |
| :--- | :---: | :---: | :---: | :---: |
| Manage project settings & members | Yes | No | No | No |
| Submit unstructured requirements | Yes | Yes | Yes | Yes |
| Trigger AI requirement analysis | Yes | Yes | No | No |
| Approve/reject AI proposals | Yes | Yes | No | No |
| Manage Epics, Stories & Acceptance Criteria | Yes | Yes | Limited (comment/flag) | No |
| Prioritize Product Backlog | Yes | Yes | No | No |
| Create/start/complete Sprints | Yes | Yes | No | No |
| Create & move Tasks on Kanban board | Yes | Yes | Yes | No |
| View Traceability Matrix & Analytics | Yes | Yes | Yes | Read-only (summary) |
| Submit Stakeholder Feedback | Yes | Yes | Yes | Yes |
| Resolve/triage Stakeholder Feedback | Yes | Yes | No | No |

---

## 4. Functional Requirements

### 4.1 Authentication & Access Control (`FR-AUTH`)
- **FR-AUTH-01:** Users shall register with name, email, and password (hashed using `bcryptjs`), and authenticate using JWT access tokens.
- **FR-AUTH-02:** The system shall support role-aware route protection on both backend REST endpoints and frontend React routes.
- **FR-AUTH-03:** Users shall belong to one or more projects with an explicit per-project role (`project_owner`, `product_owner`, `developer`, `stakeholder`).
- **FR-AUTH-04:** Users shall be able to view and update their own profile and change passwords securely.

### 4.2 Project Management (`FR-PROJ`)
- **FR-PROJ-01:** Authorized users shall create, view, update, and archive software projects with name, key prefix (e.g., `AGW`), description, status, and methodology metadata.
- **FR-PROJ-02:** Project Owners shall invite existing users by email, assign project roles, update roles, and remove members.
- **FR-PROJ-03:** All project-scoped artifacts (requirements, epics, stories, sprints, tasks, feedback) shall be strictly isolated by `projectId`.

### 4.3 Requirement Management (`FR-REQ`)
- **FR-REQ-01:** Users (especially Stakeholders and Product Owners) shall submit unstructured requirement text along with optional title, source context (e.g., interview, email, workshop), and attachments/references metadata.
- **FR-REQ-02:** Each requirement shall track a lifecycle status (`submitted`, `analyzing`, `analyzed`, `clarification_needed`, `approved`, `rejected`, `implemented`).
- **FR-REQ-03:** Users shall filter, search, and edit raw requirements while preserving revision history or version notes when re-analyzed.

### 4.4 AI Requirement Analysis (`FR-AI`)
- **FR-AI-01:** The backend shall send unstructured requirements and project context to the **Google Gemini API** using structured JSON output prompts.
- **FR-AI-02:** The AI analysis shall classify extracted items as **Functional** or **Non-Functional** requirements (including NFR categories such as Security, Performance, Usability, Reliability).
- **FR-AI-03:** The AI analysis shall detect **ambiguities, contradictions, missing actors, and incomplete edge cases**, returning concrete clarification questions for stakeholders.
- **FR-AI-04:** The AI analysis shall suggest MoSCoW priority (`Must`, `Should`, `Could`, `Wont`) and rationale.
- **FR-AI-05:** The AI analysis shall propose candidate **Epics**, **User Stories**, and **Acceptance Criteria** as reviewable drafts without auto-committing them to the active backlog until approved.
- **FR-AI-06:** All AI runs shall persist prompt/model metadata, latency, and raw/parsed output status for auditability and error recovery.

### 4.5 Epic Management (`FR-EPIC`)
- **FR-EPIC-01:** Product Owners shall create Epics manually or promote AI-suggested Epics from an analyzed requirement.
- **FR-EPIC-02:** Epics shall track title, description, business value, priority, status (`backlog`, `in_progress`, `completed`, `archived`), and target release/quarter.
- **FR-EPIC-03:** Users shall view all User Stories and aggregated progress rollup under each Epic.

### 4.6 User Story Management (`FR-STORY`)
- **FR-STORY-01:** Product Owners shall create, edit, split, or approve User Stories formatted with persona/role, goal, and benefit (*As a..., I want..., So that...*).
- **FR-STORY-02:** Stories shall support story point estimation (Fibonacci scale), priority (`critical`, `high`, `medium`, `low`), status (`draft`, `ready`, `in_sprint`, `in_progress`, `in_review`, `done`), assignee, and parent Epic linkage.
- **FR-STORY-03:** Stories generated by AI shall be clearly tagged with source provenance (`ai_generated` vs. `manual`) and source `requirementId`.

### 4.7 Acceptance Criteria (`FR-AC`)
- **FR-AC-01:** Each User Story shall support one or more structured Acceptance Criteria (supporting *Given / When / Then* or checklist format).
- **FR-AC-02:** Product Owners shall edit, add, reorder, or delete Acceptance Criteria, and Developers/QA/POs shall mark individual criteria as `pending`, `met`, or `failed`.
- **FR-AC-03:** A User Story shall surface acceptance criteria completion ratio before being marked `done`.

### 4.8 Product Backlog (`FR-BACKLOG`)
- **FR-BACKLOG-01:** The Product Backlog view shall list all unassigned/unscheduled User Stories ordered by backlog rank/priority.
- **FR-BACKLOG-02:** Product Owners shall reorder backlog items, filter by Epic/Priority/Status/Type, and bulk-assign stories to upcoming Sprints.
- **FR-BACKLOG-03:** Backlog items shall display readiness indicators (e.g., whether Acceptance Criteria exist and whether linked requirements have unresolved ambiguities).

### 4.9 Sprint Planning (`FR-SPRINT`)
- **FR-SPRINT-01:** Product Owners shall create Sprints with name, sprint goal, start date, end date, and planned capacity (story points).
- **FR-SPRINT-02:** Sprints shall follow a controlled lifecycle (`planned`, `active`, `completed`, `cancelled`), enforcing at most one `active` Sprint per project at a time (or configurable limit).
- **FR-SPRINT-03:** During Sprint Planning, teams shall move `ready` User Stories between the Product Backlog and the Sprint Backlog while seeing real-time committed points vs. capacity.
- **FR-SPRINT-04:** Completing a Sprint shall record final completed points and optionally roll unfinished stories back to the Product Backlog.

### 4.10 Task Management (`FR-TASK`)
- **FR-TASK-01:** Developers and Product Owners shall decompose Sprint User Stories into granular Tasks (e.g., `frontend`, `backend`, `database`, `testing`, `devops`, `documentation`).
- **FR-TASK-02:** Tasks shall track title, description, assignee, estimated hours, remaining hours, priority, and status (`todo`, `in_progress`, `in_review`, `blocked`, `done`).

### 4.11 Kanban Board (`FR-KANBAN`)
- **FR-KANBAN-01:** The platform shall provide an interactive Kanban Board scoped to the active Sprint (and filterable by assignee, story, or task type).
- **FR-KANBAN-02:** Users with Task permissions shall transition tasks across workflow columns (`To Do`, `In Progress`, `In Review`, `Blocked`, `Done`) with optimistic UI updates and backend state validation.

### 4.12 Requirement Traceability (`FR-TRACE`)
- **FR-TRACE-01:** AgileWise shall maintain explicit bi-directional traceability links connecting:
  `Stakeholder Requirement -> Epic -> User Story -> Acceptance Criteria -> Task` and `Feedback -> Target Artifact`.
- **FR-TRACE-02:** Users shall inspect a **Requirement Traceability Matrix (RTM)** showing coverage status (e.g., requirements without stories, stories without acceptance criteria, stories without tasks).
- **FR-TRACE-03:** When a Requirement is updated or marked ambiguous, linked downstream Epics/Stories shall be flagged for impact review.

### 4.13 Stakeholder Feedback (`FR-FEEDBACK`)
- **FR-FEEDBACK-01:** Stakeholders shall submit feedback (approval, change request, clarification response, defect/concern) linked to a specific Requirement, Epic, User Story, or Sprint.
- **FR-FEEDBACK-02:** Product Owners shall triage feedback (`open`, `under_review`, `accepted`, `declined`, `resolved`) and optionally convert accepted change requests into new Requirements or Stories.

### 4.14 Dashboard & Analytics (`FR-DASH`)
- **FR-DASH-01:** Provide role-tailored summary KPIs: total requirements, ambiguity rate, backlog readiness, active sprint progress, task distribution, and open stakeholder feedback.
- **FR-DASH-02:** Display visual progress indicators: Sprint progress/burndown data, Epic completion bars, Requirement coverage metrics, and Sprint velocity across completed sprints.

---

## 5. Non-Functional Requirements

| Category | ID | Requirement |
| :--- | :--- | :--- |
| **Security** | `NFR-SEC-01` | Passwords hashed with `bcryptjs` (salt rounds >= 10). JWT signed with strong secret stored exclusively in backend environment variables. |
| **Security** | `NFR-SEC-02` | **Google Gemini API key must never be exposed** in client code, browser bundles, logs, or API error payloads. All AI requests traverse the Express backend. |
| **Security** | `NFR-SEC-03` | Input validation and sanitization on all REST endpoints to prevent NoSQL injection, XSS payloads, and malformed requests. Rate limiting on auth and AI endpoints. |
| **Performance** | `NFR-PERF-01` | Standard CRUD REST endpoints should respond within `< 300 ms` under normal load (excluding external LLM round-trips). |
| **Performance** | `NFR-PERF-02` | MongoDB collections must use compound indexes aligned with project-scoped queries (`projectId` + status/sprint/order). |
| **Reliability** | `NFR-REL-01` | AI calls must handle timeouts, rate limits, and malformed model JSON gracefully with schema validation, retries/backoff, and clear user feedback. |
| **Scalability** | `NFR-SCAL-01` | Stateless JWT-authenticated Express REST API ready for horizontal scaling on Render; database hosted on MongoDB Atlas. |
| **Maintainability** | `NFR-MAINT-01` | Pure JavaScript (ES Modules or consistent CommonJS) across frontend and backend; strict separation of routes, validators, controllers, services, and models. |
| **Usability** | `NFR-USE-01` | Responsive React + Tailwind CSS UI supporting desktop and tablet breakpoints, clear loading/empty/error states, and accessible keyboard navigation. |
| **Portability** | `NFR-PORT-01` | Frontend deployable to Vercel, backend deployable to Render, database on MongoDB Atlas using environment-driven configuration. |

---

## 6. Technical Constraints & Assumptions

1. **JavaScript Only:** Both `client/` and `server/` must use standard JavaScript (`.js` / `.jsx`). TypeScript (`.ts` / `.tsx`) is explicitly excluded.
2. **Approved Stack Only:** React + Vite + Tailwind CSS + React Router DOM + Axios + Lucide React on the frontend; Node.js + Express + Mongoose + JWT + `bcryptjs` + Google Gemini SDK on the backend.
3. **Human-in-the-Loop AI:** AI accelerates requirement engineering but never bypasses human product governance; generated artifacts are persisted cleanly and editable.
4. **Incremental Delivery:** Development proceeds across six structured sprints following Phase 0 planning approval.
