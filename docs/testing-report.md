# AgileWise — Automated Testing Report

## 1. Test Stack & Isolation Strategy
- **Backend (`server/`):** Native Node test runner (`node --test tests/*.test.js`) + Supertest + isolated `mongodb-memory-server` database. All Gemini AI routes use deterministic test adapters (`setGeminiAdapterForTests`) to avoid consuming production API quota and prevent network flakiness.
- **Frontend (`client/`):** Vitest (`v5.1.2`) + React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`) running in `jsdom`.

## 2. Backend Test Suites (`server/tests/`)
| Suite | Scope Covered |
| :--- | :--- |
| `sprint1.test.js` | Health, Registration (`bcryptjs`), Login (JWT), Profile, Password Change, Logout, Project CRUD & Member RBAC |
| `sprint2.test.js` | Requirements CRUD, Search/Filter/Pagination, Ownership & Cross-Project isolation, Cascade delete |
| `sprint3_ai.test.js` | AI Requirement Analysis, Ambiguity resolution, Malformed/Timeout recovery, Human review promotion |
| `workflow.test.js` | Name+Description Create -> AI Project Plan -> Edit/Approve -> Reqs -> Epics -> Stories -> AC -> Traceability & AI failure rollback |
| `product_backlog.test.js` | Phase 7 MoSCoW Backlog, Story Points, Circular dependency guard, Approval, AI Analysis, Sprint readiness |
| `sprint_planning.test.js` | Phase 8 Sprint Configuration, Team Capacity, Task Decomposition & Allocation, Dependency cycles, Sprint Activation |
| `kanban_execution.test.js` | Phase 9 5-Column Kanban, Transition & RBAC review enforcement, Blockers, Comments, Activity audit, AC Verification & Story completion, Sprint Completion Snapshot & AI Review |
| `analytics_dashboard.test.js` | Phase 10 Progress metrics, Burndown/Burnup, Velocity, CFD, Coverage, Health, Forecast, Stakeholder privacy redaction, Snapshots, Risks, Feedback & Reports |
| `e2e_security_perf.test.js` | Phase 11 Complete 10-Stage E2E lifecycle, Zod param validation, NoSQL operator stripping, Helmet/RateLimit headers, Dashboard latency check |

## 3. Frontend Test Suite (`client/src/test/`)
- `uiComponents.test.jsx`: Verifies `ProtectedRoute` auth redirect/rendering, 10-stage `WorkflowStepper`, `AnalyticsSummaryAndHealth` (5 independent progress bars + advisory forecast labels), `ChartCard` empty state, and `CompleteSprintModal`.

## 4. Mocked vs. Live Gemini Verification
- All automated suites run deterministically using controlled AI mocks (`setGeminiAdapterForTests`).
- Live Gemini API integration requires starting the server locally or on Render with a valid `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env` and executing interactive smoke tests per [deployment-guide.md](./deployment-guide.md).
