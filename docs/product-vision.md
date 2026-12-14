# AgileWise — Product Vision & Goals

## 1. Product Vision Statement

> For software product teams, product owners, business analysts, and stakeholders who struggle to convert messy, unstructured business inputs into clear, testable software specifications, **AgileWise** is an AI-Assisted Agile Requirement Engineering Platform that transforms raw stakeholder prose into structured, prioritized, and traceable Agile artifacts—with mandatory human-in-the-loop governance from requirement intake through sprint delivery.

---

## 2. Problem Statement

Software projects frequently fail or slip schedules not because engineering teams cannot write code, but because initial requirements are incomplete, contradictory, poorly structured, or disconnected from sprint execution. Stakeholder inputs arrive as raw meeting transcripts, emails, chat messages, and high-level wishlists. Translating those inputs into well-formed Epics, User Stories, and testable Acceptance Criteria is time-consuming, inconsistent across team members, and rarely preserves traceability once work enters a Sprint.

---

## 3. Existing Problems in Manual Requirement Engineering

| Problem Area | Impact on Delivery Teams |
| :--- | :--- |
| **Unstructured Inputs** | Stakeholders submit vague paragraphs rather than structured *As a / I want / So that* stories or testable criteria. |
| **Hidden Ambiguities** | Contradictions, missing error states, and undefined non-functional constraints (security, performance) are discovered late during coding or QA. |
| **High Decomposition Overhead** | Product Owners and Business Analysts spend hours manually writing Epics, User Stories, and *Given / When / Then* criteria. |
| **Inconsistent Prioritization** | Without structured impact/value context, backlogs become flat wishlists where everything is marked "High Priority." |
| **Broken Traceability** | Once tasks move onto a Kanban board, teams lose visibility into which stakeholder requirement motivated a task—or which requirements have zero coverage. |
| **Disconnected Stakeholder Feedback** | Client/business feedback lives in emails or spreadsheets rather than being linked directly to the artifacts under review. |

---

## 4. Proposed AgileWise Solution

AgileWise bridges **Requirement Engineering (RE)** and **Agile Execution** in a single MERN web platform powered by server-side **Google Gemini API** intelligence:

1. **Centralized Requirement Intake:** Stakeholders and product teams submit raw, unstructured requirements with source context (`meeting_notes`, `email`, `interview`, `stakeholder_form`).
2. **Backend AI Requirement Analysis:** AgileWise sends the requirement to the Google Gemini API (strictly server-side) and returns structured JSON containing:
   - Functional vs. Non-Functional classification (plus NFR categories such as Security, Performance, Usability, Reliability).
   - Detected ambiguities, contradictions, missing actors/edge cases, clarification questions, and a completeness score (`0–100`).
   - Suggested MoSCoW priority (`Must`, `Should`, `Could`, `Wont`) with rationale.
   - Candidate **Epics**, **User Stories**, and **Given / When / Then Acceptance Criteria**.
3. **Human-in-the-Loop Governance:** AI results are never auto-committed to the active Product Backlog. Product Owners/Business Analysts review, edit, and explicitly approve selected proposals.
4. **End-to-End Agile Execution:** Approved items flow seamlessly into the **Product Backlog**, **Sprint Planning**, **Task Breakdown**, **Kanban Board**, **Requirement Traceability Matrix (RTM)**, **Stakeholder Feedback**, and **Project Analytics**.

---

## 5. Target Users

1. **Project Owners:** Teams or technical leads setting up projects, managing members, and overseeing governance.
2. **Product Owners:** Product managers responsible for backlog quality, requirement approval, prioritization, and sprint goals.
3. **Business Analysts:** Analysts translating stakeholder needs, resolving ambiguities, and verifying acceptance criteria quality.
4. **Developers:** Engineers decomposing stories into tasks, tracking acceptance criteria, and delivering via the Kanban board.
5. **Stakeholders:** Business sponsors, clients, or domain experts submitting raw needs and reviewing delivered artifacts.

---

## 6. Business Objectives

| ID | Business Objective |
| :--- | :--- |
| **BO-01** | Reduce the manual effort required to convert raw stakeholder requirements into Sprint-ready User Stories and Acceptance Criteria. |
| **BO-02** | Catch requirement ambiguities and missing Non-Functional Requirements *before* Sprint commitment, lowering rework costs. |
| **BO-03** | Establish 100% auditable requirement-to-task traceability across Agile delivery cycles. |
| **BO-04** | Improve stakeholder confidence and alignment through transparent status visibility and structured artifact feedback. |
| **BO-05** | Deliver a practical, lightweight MVP tailored for small-to-mid-sized Agile teams without heavy enterprise configuration overhead. |

---

## 7. Product Goals

1. **Structured Intake & Lifecycle Control:** Track every raw requirement from `submitted` through `analyzed`, `clarification_needed`, `approved`, and `implemented`.
2. **Reliable, Auditable AI Assistance:** Enforce strict JSON schema validation on Gemini outputs, log every AI run, and enforce human approval before backlog creation.
3. **Unified Agile Workspace:** Connect Backlog Management, Sprint Planning, Task Tracking, and Kanban execution in one cohesive interface.
4. **Actionable Traceability & Visibility:** Provide an automated Requirement Traceability Matrix (RTM) and role-relevant KPIs.

---

## 8. Expected Benefits

- **Faster Backlog Refinement:** Draft Epics, Stories, and Acceptance Criteria generated in seconds rather than hours.
- **Higher Specification Quality:** Standardized *As a / I want / So that* and *Given / When / Then* formats paired with automated ambiguity checks.
- **Lower Rework & Scope Creep:** Every Sprint task traces back to an approved requirement; uncovered requirements are spotted immediately.
- **Clear Accountability:** Role-based permissions separate governance (PO/BA) from execution (Developers) and review (Stakeholders).

---

## 9. Product Scope (MVP)

The AgileWise MVP covers the following capabilities across six two-week Sprints:
- JWT Authentication and project-scoped Role-Based Access Control (RBAC).
- Multi-project management and team member role assignment.
- Unstructured Requirement submission, filtering, search, and lifecycle status tracking.
- Backend Google Gemini API integration for requirement classification, ambiguity/completeness analysis, MoSCoW priority suggestion, and candidate Epic/Story/Acceptance Criteria generation.
- Human-in-the-loop review and approval of AI-generated artifacts into the Product Backlog.
- Manual CRUD and management of Epics, User Stories, Acceptance Criteria, and prioritized Product Backlog.
- Time-boxed Sprint Planning (capacity tracking, start/complete with unfinished story rollover).
- Story Task decomposition and active Sprint Kanban Board.
- Automated Requirement Traceability Matrix (RTM) with orphan/gap detection.
- Stakeholder Feedback submission and Product Owner triage.
- Project Overview KPI Dashboard and Sprint/Epic progress tracking.

---

## 10. Out-of-Scope Features (Deferred Beyond MVP)

To keep the MVP focused, realistic for a solo developer, and maintainable, the following are explicitly **out of scope for MVP** (some tracked as Future Scope backlog items):
- Third-party Jira / Linear / GitHub Issues two-way sync.
- Real-time WebSocket collaborative cursor editing or live chat.
- Custom user-defined RBAC role builder UI (architecture supports it; UI is deferred).
- Automatic downstream impact-flagging email/webhook notifications.
- Multi-sprint historical velocity & burndown trend charting and CSV/PDF report exports.
- Native mobile apps, SSO/OAuth2 enterprise federation, or billing/subscription management.

---

## 11. Success Metrics

| Metric | Target (MVP Release) | Measurement Method |
| :--- | :--- | :--- |
| **AI Proposal Usability** | >= 70% of AI-generated User Stories approved (with or without minor edits) | `approved` vs. generated stories tracked in `aianalyses` |
| **Specification Completeness** | 100% of Sprint-ready stories have >= 1 testable Acceptance Criterion | RTM coverage query |
| **Requirement Traceability** | 100% of AI-promoted Epics/Stories linked automatically to source Requirement | `traceabilitylinks` integrity check |
| **Ambiguity Detection Coverage** | Ambiguities flagged prior to Sprint Planning on incomplete test requirements | Integration test & UAT benchmark |
| **API Reliability & Latency** | < 300 ms p95 for non-AI CRUD endpoints; graceful error recovery on AI failures | Supertest & Postman test runs |
| **Delivery Readiness** | All 6 Sprints completed with passing automated tests and live Vercel/Render/Atlas deployment | Sprint 6 release verification |
