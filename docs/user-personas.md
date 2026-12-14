# AgileWise — User Personas & Role Mapping

## 1. Overview

AgileWise defines five practical user personas reflecting real Agile Requirement Engineering workflows.

> **Architecture Alignment Note:** As established in Phase 0 ([architecture.md](./architecture.md)), the MVP technical RBAC registry implements four system role keys: `project_owner`, `product_owner`, `developer`, and `stakeholder`. The **Business Analyst** persona operates using `product_owner` capability permissions (or a future `business_analyst` role key via the extensible permission registry without schema changes).

---

## 2. Detailed Personas

### Persona 1: Project Owner (`project_owner`)
- **Profile:** Technical Lead, Engineering Manager, or Project Sponsor who sets up the workspace, onboarded teams, and governance rules.
- **Responsibilities:**
  - Create and configure AgileWise software projects (name, unique project key, sprint defaults).
  - Invite team members, assign roles, update roles, and remove inactive members.
  - Monitor overall project delivery health, backlog governance, and milestone progress.
- **Goals:**
  - Maintain clean project boundaries so teams and artifacts never leak across projects.
  - Ensure every team member has only the permissions appropriate for their responsibilities.
- **Problems / Pain Points:**
  - Scattered tools where user permissions are either overly open or overly complex to configure.
  - Lack of high-level visibility across requirement intake, sprint delivery, and stakeholder satisfaction.
- **Required Features:**
  - Project creation, editing, and archiving (`EPIC-002`).
  - Team member invitation and role management (`EPIC-002`).
  - Full read/governance access across requirements, backlog, sprints, traceability, and dashboard (`EPIC-001`–`EPIC-012`).
- **Permissions:**
  - All project administration permissions (`project:*`, `member:*`) plus full governance access across requirements, AI analysis, backlog, sprints, tasks, traceability, feedback, and analytics.

---

### Persona 2: Product Owner (`product_owner`)
- **Profile:** Product Manager or Agile Product Owner accountable for maximizing product value and maintaining a healthy Product Backlog.
- **Responsibilities:**
  - Review raw stakeholder requirements and trigger AI analysis.
  - Evaluate AI-detected ambiguities and coordinate clarifications with stakeholders.
  - Review, refine, and approve AI-proposed Epics, User Stories, and Acceptance Criteria.
  - Prioritize the Product Backlog, define Sprint Goals, start/complete Sprints, and triage Stakeholder Feedback.
- **Goals:**
  - Turn messy stakeholder requests into Sprint-ready, testable User Stories quickly.
  - Prevent ambiguous or unverified work from entering active Sprints.
- **Problems / Pain Points:**
  - Hours spent rewriting unstructured emails/meeting notes into *As a / I want / So that* stories.
  - Difficulty justifying backlog priority or proving requirement coverage to stakeholders.
- **Required Features:**
  - Requirement lifecycle management & clarification tracking (`EPIC-003`).
  - AI Requirement Analysis, Ambiguity Detection & Approval workflow (`EPIC-004`, `EPIC-005`, `EPIC-006`).
  - Product Backlog prioritization & Sprint Planning (`EPIC-007`, `EPIC-008`).
  - Requirement Traceability Matrix & Feedback Triage (`EPIC-010`, `EPIC-011`).
- **Permissions:**
  - Read/write/approve on Requirements, AI Analysis, Epics, User Stories, Acceptance Criteria, Product Backlog, Sprints, and Feedback Triage; read/write on Tasks; read on Traceability and Dashboard. Cannot delete/archive the project or manage project membership.

---

### Persona 3: Business Analyst (`product_owner` capability scope in MVP)
- **Profile:** Requirements Engineer or Business Analyst focused on elicitation, requirement quality, functional/NFR separation, and traceability.
- **Responsibilities:**
  - Capture structured and unstructured stakeholder inputs from interviews and workshops.
  - Analyze Functional vs. Non-Functional requirements, resolve ambiguities, and write/refine *Given / When / Then* Acceptance Criteria.
  - Audit the Requirement Traceability Matrix (RTM) to ensure zero uncovered requirements or untestable stories.
- **Goals:**
  - Ensure every business need is unambiguous, complete, classified, and verifiable before development starts.
  - Maintain clean bi-directional links between business requirements and engineering deliverables.
- **Problems / Pain Points:**
  - Non-functional requirements (security, latency, reliability) frequently get omitted in informal user stories.
  - Manually maintaining spreadsheet RTMs becomes stale as soon as a Sprint starts.
- **Required Features:**
  - Requirement submission with source context (`EPIC-003`).
  - AI Functional/NFR classification, ambiguity flags & completeness scoring (`EPIC-004`).
  - Acceptance Criteria editor & verification (`EPIC-006`).
  - Requirement Traceability Matrix & coverage gap reports (`EPIC-010`).
- **Permissions:**
  - Mapped to `product_owner` permissions in MVP (can be split into a dedicated `business_analyst` role key post-MVP that excludes Sprint start/complete if desired).

---

### Persona 4: Developer (`developer`)
- **Profile:** Full-Stack, Frontend, Backend, or QA Engineer responsible for implementing Sprint stories and verifying acceptance criteria.
- **Responsibilities:**
  - Inspect Sprint stories and their Acceptance Criteria.
  - Decompose assigned Sprint stories into granular engineering/testing tasks.
  - Update task progress on the Kanban Board (`To Do` -> `In Progress` -> `In Review` -> `Blocked` -> `Done`).
  - Verify or flag Acceptance Criteria status (`met` / `failed`) and submit technical questions/feedback.
- **Goals:**
  - Work from clear, unambiguous stories with concrete *Given / When / Then* expectations.
  - Keep Sprint work visible without heavyweight ceremony overhead.
- **Problems / Pain Points:**
  - Starting development on vague tickets that lack edge-case or NFR clarity.
  - Losing context on why a task exists or which requirement it fulfills.
- **Required Features:**
  - Read-only view of Requirements, Epics, Stories, and Traceability (`EPIC-003`, `EPIC-005`, `EPIC-010`).
  - Acceptance Criteria verification updates (`EPIC-006`).
  - Task creation, hour estimation, and Kanban Board status updates (`EPIC-009`).
  - Submit technical feedback/concerns (`EPIC-011`).
- **Permissions:**
  - Read access to Requirements, AI Analysis results, Epics, Backlog, Sprints, Traceability, and Dashboard; update Acceptance Criteria verification status; full CRUD/transition on Tasks (`EPIC-009`); submit Requirements/Feedback. Cannot approve AI proposals, reorder Product Backlog, or start/complete Sprints.

---

### Persona 5: Stakeholder (`stakeholder`)
- **Profile:** Business Sponsor, Client Representative, Domain Expert, or End-User Advocate.
- **Responsibilities:**
  - Submit unstructured requirements, problem descriptions, and feature requests.
  - Answer clarification questions when requirements are flagged as ambiguous.
  - Review progress summaries and submit structured feedback on delivered stories or sprints.
- **Goals:**
  - Communicate needs in plain business language without learning technical Agile jargon.
  - Verify that submitted requirements are understood, prioritized, and progressing toward delivery.
- **Problems / Pain Points:**
  - Feeling shut out of engineering tools or forced to write formal tickets.
  - Not knowing whether a submitted request was analyzed, deferred, or implemented.
- **Required Features:**
  - Simple Requirement Submission form & status tracking (`EPIC-003`).
  - Read-only Dashboard & requirement progress view (`EPIC-012`).
  - Stakeholder Feedback submission on Requirements, Stories, or Sprints (`EPIC-011`).
- **Permissions:**
  - Submit and view own/project Requirements; view summary Dashboard and Traceability status; submit Feedback. Cannot run AI analyses, approve backlog items, modify Sprints/Tasks, or manage project members.

---

## 3. Consolidated Persona-to-Permission Matrix (MVP)

| Feature Area | Project Owner | Product Owner / BA | Developer | Stakeholder |
| :--- | :---: | :---: | :---: | :---: |
| Project Settings & Member Roles | Full | Read | Read | Read (basic) |
| Submit Unstructured Requirements | Yes | Yes | Yes | Yes |
| Edit / Status-Change Requirements | Full | Full | Read | Own (submitted only) |
| Trigger Gemini AI Analysis | Yes | Yes | No | No |
| Approve AI Proposals to Backlog | Yes | Yes | No | No |
| Manage Epics, Stories & Backlog Rank | Full | Full | Read | Read (summary) |
| Manage / Verify Acceptance Criteria | Full | Full | Verify (`met`/`failed`) | Read |
| Create / Start / Complete Sprints | Full | Full | Read | Read (summary) |
| Create & Move Tasks on Kanban | Full | Full | Full | No |
| View Traceability Matrix (RTM) | Yes | Yes | Yes | Read-only |
| Submit Stakeholder Feedback | Yes | Yes | Yes | Yes |
| Triage / Resolve Feedback | Yes | Yes | No | No |
| View Analytics Dashboard | Full | Full | Full | Summary KPIs |
