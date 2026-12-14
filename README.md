# AgileWise — AI-Assisted Agile Requirement Engineering Platform

**AgileWise** is a full-stack MERN application that transforms unstructured stakeholder requirements into structured, traceable Agile artifacts—Epics, User Stories, Acceptance Criteria, Product Backlogs, Sprint Plans, and Kanban Tasks—powered by backend-orchestrated **Google Gemini API** intelligence.

> **Current Status:** **Phase 11 Complete — Tested, Hardened, Optimized & Deployment-Configured (Cloud Deployment Pending User Provisioning)**
> Complete 10-stage workflow implemented (**Project Info & Team → AI Project Plan → Requirements → Epics → User Stories → Acceptance Criteria → Product Backlog → Sprint Planning & Task Allocation → Kanban Board & Progress Tracking → Dashboard & Project Analytics**, plus **Overview & Traceability**) with CI/CD (`render.yaml`, `client/vercel.json`, `.github/workflows/ci.yml`), automated test suites, and production security hardening.

---

## Key Capabilities

- **Requirement Ingestion:** Capture unstructured stakeholder prose, meeting notes, and feature requests.
- **AI Requirement Analysis (Backend Gemini API):** Classify Functional vs. Non-Functional requirements, flag ambiguities and missing details, estimate completeness, and suggest MoSCoW priorities.
- **Human-in-the-Loop Decomposition:** Review and approve AI-proposed **Epics**, **User Stories** (*As a / I want / So that*), and **Acceptance Criteria** (*Given / When / Then*) into the Product Backlog.
- **Agile Execution:** Prioritize Product Backlogs, plan time-boxed Sprints, decompose stories into engineering Tasks, and track work on a Kanban Board.
- **End-to-End Traceability & Feedback:** Maintain a Requirement Traceability Matrix (RTM), surface orphan/coverage gaps, collect Stakeholder Feedback, and visualize project analytics.
- **Extensible RBAC:** Supports **Project Owner**, **Product Owner**, **Developer**, and **Stakeholder** roles with capability-based permissions designed for future expansion.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React.js (JavaScript only), Vite, Tailwind CSS, React Router DOM, Axios, Lucide React |
| **Backend** | Node.js, Express.js (JavaScript only), REST APIs |
| **Database** | MongoDB Atlas, Mongoose ODM |
| **AI Integration** | Google Gemini API (strictly server-side) |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, CORS, Rate Limiting |
| **Testing** | Postman, Jest + Supertest (server), Vitest + React Testing Library (client) |
| **Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## Project Structure

```text
AgileWise/
├── client/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       └── utils/
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   └── validators/
├── docs/
│   ├── project-overview.md
│   ├── architecture.md
│   ├── database-design.md
│   └── development-roadmap.md
├── .gitignore
└── README.md
```

---

## Architecture & Planning Documentation

### Phase 0 — Architecture & Blueprints
- [Project Overview & Software Requirement Specification (SRS)](./docs/project-overview.md)
- [System, Frontend, Backend, RBAC, REST API & AI Architecture](./docs/architecture.md)
- [MongoDB Atlas Database Design & Traceability Graph](./docs/database-design.md)
- [Six-Sprint Development Roadmap & Phase Dependencies](./docs/development-roadmap.md)

### Phase 1 — Product Backlog & Agile Planning
- [Product Vision & Business Goals](./docs/product-vision.md)
- [User Personas & Role Mapping](./docs/user-personas.md)
- [Functional Requirements Specification (FR-001 to FR-045)](./docs/functional-requirements.md)
- [Non-Functional Requirements Specification (NFR-001 to NFR-015)](./docs/non-functional-requirements.md)
- [Product Epics (EPIC-001 to EPIC-012)](./docs/epics.md)
- [User Stories (US-001 to US-041)](./docs/user-stories.md)
- [Acceptance Criteria Catalog (AC-001 to AC-123)](./docs/acceptance-criteria.md)
- [Prioritized Product Backlog](./docs/product-backlog.md)
- [Six-Sprint Release & Iteration Plan](./docs/sprint-plan.md)
- [Agile Working Agreements (DoR, DoD & Scrum Ceremonies)](./docs/agile-working-agreements.md)
- [Requirement Traceability Matrix (RTM)](./docs/requirement-traceability-matrix.md)

### Phase 11 — Testing, Security, Performance & Production Readiness
- [Testing Report](./docs/testing-report.md)
- [Security Audit Report](./docs/security-audit.md)
- [Performance Optimization Report](./docs/performance-report.md)
- [Production Deployment Guide (Atlas, Render & Vercel)](./docs/deployment-guide.md)
- [AI Integration Architecture](./docs/ai-integration.md)
- [REST API Documentation Overview](./docs/api-documentation.md)
- [User Guide](./docs/user-guide.md)
- [Known Limitations & Future Enhancements](./docs/known-limitations.md)
- [Final Project Report](./docs/final-project-report.md)

---

## Environment Variables

Copy the example templates before starting the application locally:

- Backend: copy `server/.env.example` -> `server/.env`
- Frontend: copy `client/.env.example` -> `client/.env`

### Backend (`server/.env`)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/agilewise?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173

# Gemini AI Integration (strictly server-side)
GEMINI_API_KEY=replace_with_your_google_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_MS=30000
```

#### Obtaining & Configuring a Google Gemini API Key
1. Open [Google AI Studio](https://aistudio.google.com/) and sign in with your Google account.
2. Create an API key from **Get API key** -> **Create API key**.
3. Paste the key into `server/.env` as `GEMINI_API_KEY=<your_key>` and keep `GEMINI_MODEL=gemini-3.5-flash-lite` (or another supported Gemini model; note that `gemini-2.5-flash` returns `404 NOT_FOUND` for newer API keys).
4. **Security:** Never place `GEMINI_API_KEY` inside `client/.env` or prefix it with `VITE_`. All Gemini calls run strictly in `server/services/geminiService.js`.

### Frontend (`client/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

---

## Installation & Run Commands

### 1. Install Dependencies
```bash
# Backend dependencies
cd server
npm install

# Frontend dependencies
cd ../client
npm install
```

### 2. Run Locally (Two Terminals)
```bash
# Terminal 1 — Express API Server (from server/)
npm run dev

# Terminal 2 — React + Vite Client (from client/)
npm run dev
```

### 3. Automated Checks
```bash
# Backend Node.js test runner + Supertest integration suite (from server/)
npm test

# Frontend ESLint, Vitest component tests & Vite production build (from client/)
npm run lint
npm test
npm run build
```

### 4. Production Deployment & CI/CD
- **Backend (`server/`):** [render.yaml](./render.yaml) (`npm ci --omit=dev` / `npm start`, health check `/api/v1/health`)
- **Frontend (`client/`):** [client/vercel.json](./client/vercel.json) (`npm run build`, SPA rewrites, security headers)
- **CI Workflow:** [.github/workflows/ci.yml](./.github/workflows/ci.yml)
- Full walkthrough: [Production Deployment Guide](./docs/deployment-guide.md)

---

## Implemented REST API Endpoints (Sprint 1–3 — `/api/v1`)

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Service & MongoDB connection readiness check |

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public (rate-limited) | Register user (`bcryptjs` hash) & return JWT |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Authenticate credentials & return JWT |
| `POST` | `/api/v1/auth/logout` | Bearer JWT | Stateless logout acknowledgment |
| `GET` | `/api/v1/auth/me` | Bearer JWT | Fetch current user profile |
| `PATCH` | `/api/v1/auth/me` | Bearer JWT | Update display name or avatar URL |
| `PATCH` | `/api/v1/auth/change-password` | Bearer JWT | Verify current password & update hash |

### Projects & Membership RBAC
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects` | Bearer JWT | List projects the caller belongs to |
| `POST` | `/api/v1/projects` | Bearer JWT | Create project & assign caller as `project_owner` |
| `GET` | `/api/v1/projects/:projectId` | Member (`project:read`) | Get project details, role & resolved permissions |
| `PATCH` | `/api/v1/projects/:projectId` | `project_owner` (`project:update`) | Update project name, description, status or settings |
| `DELETE` | `/api/v1/projects/:projectId` | `project_owner` (`project:delete`) | Delete project and its memberships |
| `GET` | `/api/v1/projects/:projectId/members` | Member (`member:read`) | List project members and their roles |
| `POST` | `/api/v1/projects/:projectId/members` | `project_owner` (`member:manage`) | Invite registered user by email with role |
| `PATCH` | `/api/v1/projects/:projectId/members/:memberId` | `project_owner` (`member:manage`) | Update member role (protects last `project_owner`) |
| `DELETE` | `/api/v1/projects/:projectId/members/:memberId` | `project_owner` (`member:manage`) | Remove member (protects last `project_owner`) |

### Requirements (Sprint 2)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/:projectId/requirements` | Member (`requirement:read`) | Paginated list with `search`, `status`, `requirementType`, `suggestedPriority`, and `sourceType` filters |
| `POST` | `/api/v1/projects/:projectId/requirements` | Member (`requirement:create`) | Submit unstructured requirement (`status: 'submitted'`, sequential `KEY-REQ-N` code) |
| `GET` | `/api/v1/projects/:projectId/requirements/:reqId` | Member (`requirement:read`) | Fetch single requirement within project scope |
| `PATCH` | `/api/v1/projects/:projectId/requirements/:reqId` | `project_owner` / `product_owner` (`requirement:update`) or original `stakeholder` (draft only) | Edit requirement fields or transition lifecycle status |
| `DELETE` | `/api/v1/projects/:projectId/requirements/:reqId` | `project_owner` / `product_owner` (`requirement:delete`) | Delete unapproved (`submitted`/`rejected`) requirement (`409` on approved/analyzed/implemented) |

### AI Requirement Analysis (Sprint 3 — Server-Side `@google/genai`)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects/:projectId/ai/analyze` | `project_owner` / `product_owner` (`requirement:analyze`, rate-limited) | Analyze unstructured raw stakeholder text or an existing `requirementId` |
| `POST` | `/api/v1/projects/:projectId/ai/requirements/:reqId/analyze` | `project_owner` / `product_owner` (`requirement:analyze`, rate-limited) | Analyze an existing requirement and update classification, ambiguity flags & completeness |
| `GET` | `/api/v1/projects/:projectId/ai/runs` | Member (`requirement:read`) | Paginated AI analysis audit history for the project |
| `GET` | `/api/v1/projects/:projectId/ai/runs/:runId` | Member (`requirement:read`) | Retrieve a single AI analysis run |
| `GET` | `/api/v1/projects/:projectId/ai/requirements/:reqId/runs` | Member (`requirement:read`) | Retrieve AI analysis run history for a requirement |
| `POST` | `/api/v1/projects/:projectId/ai/runs/:runId/review` | `project_owner` / `product_owner` (`requirement:update`) | Edit, approve, or reject extracted requirements into the approved backlog |
| `PATCH` | `/api/v1/projects/:projectId/ai/requirements/:reqId/ambiguities/:flagId/resolve` | `project_owner` / `product_owner` (`requirement:update`) | Record clarification resolution note and update requirement status |

### AI Project Planning, Requirement Suggestions, Epics, Stories, Criteria & Workflow
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects/generate-plan` | Bearer JWT (rate-limited) | Create project (name + description) & generate full AI Project Plan |
| `GET` | `/api/v1/projects/:projectId/plan` | Member (`plan:read`) | Get AI Project Plan, TeamRecommendation & TechnologyRecommendation |
| `POST` | `/api/v1/projects/:projectId/plan/generate` | `plan:generate` (rate-limited) | Generate or regenerate complete Project Plan |
| `POST` | `/api/v1/projects/:projectId/plan/regenerate-section` | `plan:generate` (rate-limited) | Regenerate a single Project Plan section |
| `PATCH` | `/api/v1/projects/:projectId/plan/section` | `plan:update` | Edit any of the 9 Project Plan sections |
| `POST` | `/api/v1/projects/:projectId/plan/approve` | `plan:approve` | Approve or reject Project Plan (unlocks Requirements) |
| `POST` | `/api/v1/projects/:projectId/requirements/suggest` | `requirement:generate` (rate-limited) | Generate initial requirement suggestions from approved plan |
| `POST` | `/api/v1/projects/:projectId/requirements/regenerate` | `requirement:generate` (rate-limited) | Regenerate requirement suggestions |
| `POST` | `/api/v1/projects/:projectId/requirements/:reqId/approve` | `requirement:approve` | Approve or reject a requirement (plus `/approve-bulk`) |
| `POST` | `/api/v1/projects/with-vision` / `PATCH /:projectId/vision` | `project_owner` | Legacy/direct vision creation and updates |
| `GET` | `/api/v1/projects/:projectId/workflow/progress` | Member (`project:read`) | Get 7-stage workflow status, locks & review alerts |
| `GET` | `/api/v1/projects/:projectId/workflow/traceability` | Member (`traceability:read`) | Get end-to-end Requirement → Epic → Story → AC → Product Backlog Item traceability |
| `POST` | `/api/v1/projects/:projectId/epics/generate` | `epic:generate` (rate-limited) | Generate traceable epics from vision + requirements |
| `POST` | `/api/v1/projects/:projectId/epics/regenerate` | `epic:generate` (rate-limited) | Regenerate epics (`replace_unapproved`, `append`, or `replace_all`) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/projects/:projectId/epics` | `epic:read` / `update` / `delete` | List, edit, or delete epics |
| `POST` | `/api/v1/projects/:projectId/epics/:epicId/approve` | `epic:approve` | Approve or reject an epic (plus `/approve-bulk`) |
| `POST` | `/api/v1/projects/:projectId/stories/generate` | `story:generate` (rate-limited) | Generate user stories strictly from approved epics |
| `POST` | `/api/v1/projects/:projectId/stories/:storyId/approve` | `story:approve` | Approve or reject a user story (plus `/approve-bulk`) |
| `POST` | `/api/v1/projects/:projectId/acceptance-criteria/generate` | `criteria:generate` (rate-limited) | Generate Given-When-Then criteria strictly from approved stories |
| `GET` | `/api/v1/projects/:projectId/acceptance-criteria/stories/:storyId` | `criteria:read` | List acceptance criteria for a user story |
| `POST` | `/api/v1/projects/:projectId/acceptance-criteria/:criteriaId/approve` | `criteria:approve` | Approve or reject a criterion (plus `/approve-bulk`) |

### AI-Powered Product Backlog & Prioritization (Phase 7)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/:projectId/backlog` | Member (`backlog:read`) | List backlog items with search, filters, sorting, summary, readiness & MVP scope |
| `GET` | `/api/v1/projects/:projectId/backlog/summary` | Member (`backlog:read`) | Get backlog summary KPIs, priority/MVP distributions & conflicts |
| `GET` | `/api/v1/projects/:projectId/backlog/workflow-status` | Member (`backlog:read`) | Get backlog completion status & Sprint Planning readiness checks |
| `GET` | `/api/v1/projects/:projectId/backlog/:itemId` | Member (`backlog:read`) | Get full backlog item details with story, epic, requirements & AC |
| `POST` | `/api/v1/projects/:projectId/backlog/generate` | `backlog:generate` (rate-limited) | Generate prioritized, estimated, dependency-checked Product Backlog with Gemini |
| `POST` | `/api/v1/projects/:projectId/backlog/regenerate` | `backlog:generate` (rate-limited) | Regenerate AI backlog recommendations while preserving approved/edited items |
| `POST` | `/api/v1/projects/:projectId/backlog/:itemId/regenerate` | `backlog:generate` (rate-limited) | Regenerate AI recommendation for a single unapproved backlog item |
| `POST` | `/api/v1/projects/:projectId/backlog/analyze` | `backlog:analyze` (rate-limited) | Run advisory AI backlog health & gap analysis |
| `PATCH` | `/api/v1/projects/:projectId/backlog/analysis/recommendations/:recId` | `backlog:update` | Acknowledge or dismiss an advisory AI backlog recommendation |
| `PATCH` | `/api/v1/projects/:projectId/backlog/:itemId` | `backlog:update` | Edit priority, business value, points, order, dependencies, MVP scope & role |
| `PATCH` | `/api/v1/projects/:projectId/backlog/:itemId/priority` | `backlog:update` | Update MoSCoW priority, rationale & business value score |
| `PATCH` | `/api/v1/projects/:projectId/backlog/:itemId/estimate` | `backlog:estimate` | Update Fibonacci story point estimate, complexity, risks & assumptions (includes Developers) |
| `PATCH` | `/api/v1/projects/:projectId/backlog/:itemId/dependencies` | `backlog:update` | Update prerequisite story dependencies with cycle & project-scope validation |
| `PATCH` | `/api/v1/projects/:projectId/backlog/reorder` | `backlog:update` | Persist reordered implementation sequence |
| `POST` | `/api/v1/projects/:projectId/backlog/:itemId/approve` | `backlog:approve` | Approve (or reject via `action`) an individual backlog item |
| `POST` | `/api/v1/projects/:projectId/backlog/:itemId/reject` | `backlog:approve` | Reject an individual backlog item |
| `POST` | `/api/v1/projects/:projectId/backlog/approve-bulk` | `backlog:approve` | Bulk approve or reject selected or all eligible backlog items |
| `POST` | `/api/v1/projects/:projectId/backlog/mvp-review` | `backlog:approve` | Mark AI MVP scope recommendation as reviewed |
| `POST` | `/api/v1/projects/:projectId/backlog/complete` | `backlog:approve` | Validate readiness checks and prepare Product Backlog for Sprint Planning |

### AI-Powered Sprint Planning & Task Allocation (Phase 8)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/:projectId/sprints` | Member (`sprint:read`) | Get SprintPlan, TeamCapacity, Sprints, Tasks, Allocations, Workload & Unplanned Backlog |
| `POST` | `/api/v1/projects/:projectId/sprints/generate-plan` | `sprint:generate` (rate-limited) | Generate Sprint Configuration, Team Capacity & Story Distribution with Gemini |
| `POST` | `/api/v1/projects/:projectId/sprints/regenerate-plan` | `sprint:generate` (rate-limited) | Regenerate unapproved sprints while preserving approved/active sprints |
| `PATCH` | `/api/v1/projects/:projectId/sprints/plan-config` | `sprint:manage` | Update sprint duration, capacity points, start date, or testing strategy |
| `PATCH` | `/api/v1/projects/:projectId/sprints/:sprintId` | `sprint:manage` | Edit sprint metadata, dates, capacity, or capacity warning review |
| `POST` | `/api/v1/projects/:projectId/sprints/move-story` | `sprint:manage` | Move approved user stories between planned sprints (or to unplanned) |
| `GET` / `PATCH` | `/api/v1/projects/:projectId/sprints/capacity` | `sprint:read` / `capacity:update` | View or update team capacity assumptions & per-role allocation |
| `GET` | `/api/v1/projects/:projectId/sprints/workload` | Member (`sprint:read`) | Compute role & member workload balancing and utilization % |
| `POST` | `/api/v1/projects/:projectId/sprints/generate-tasks` | `task:generate` (rate-limited) | Decompose sprint stories into actionable tasks in batches (also `/:sprintId/generate-tasks`) |
| `POST` | `/api/v1/projects/:projectId/sprints/generate-allocations` | `task:assign` (rate-limited) | Recommend role & registered member task allocations |
| `POST` | `/api/v1/projects/:projectId/sprints/analyze` | `sprint:analyze` (rate-limited) | Run advisory AI Sprint Plan & Workload risk analysis |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/approve` | `sprint:approve` | Approve or reject an individual sprint |
| `POST` | `/api/v1/projects/:projectId/sprints/approve-plan` | `sprint:approve` | Approve complete sprint plan once sprints & tasks are approved |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/start` | `sprint:start` | Validate readiness, activate approved sprint, and prepare Kanban Board |
| `GET` / `POST` | `/api/v1/projects/:projectId/tasks` | `task:read` / `task:create` | List filtered tasks or create manual task |
| `PATCH` / `DELETE` | `/api/v1/projects/:projectId/tasks/:taskId` | `task:update` / `task:delete` | Edit task, dependencies (cycle-checked), sprint, or delete task |
| `PATCH` | `/api/v1/projects/:projectId/tasks/:taskId/estimate` | `task:estimate` | Update task effort hours (includes Developers) |
| `PATCH` | `/api/v1/projects/:projectId/tasks/:taskId/assign` | `task:assign` | Assign/reassign task to a registered project member (or leave unassigned) |
| `POST` | `/api/v1/projects/:projectId/tasks/:taskId/approve` | `task:approve` | Approve or reject task (plus `/approve-bulk`) |

### Kanban Board, Task Execution, QA Verification & AI Progress Tracking (Phase 9)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/:projectId/sprints/:sprintId/board` | Member (`task:read`) | Load 5-column Kanban Board (`todo`, `in_progress`, `in_review`, `testing`, `done`), sprint progress & team workload |
| `PATCH` | `/api/v1/projects/:projectId/tasks/:taskId/move` | `task:move` (+ `task:review` for QA/Done transitions) | Validate workflow transition, dependency & blocker rules, optimistic concurrency, update order & log activity |
| `GET` | `/api/v1/projects/:projectId/tasks/:taskId/details` | Member (`task:read`) | Get full task details, comments, activity audit trail, blockers & acceptance criteria |
| `PATCH` | `/api/v1/projects/:projectId/tasks/:taskId/execution` | `task:update` | Update task metadata, assignee, priority, estimate or due date during execution |
| `POST` | `/api/v1/projects/:projectId/tasks/:taskId/effort` | `task:log_effort` | Log actual working hours against task |
| `POST` | `/api/v1/projects/:projectId/tasks/:taskId/comments` | `task:comment` | Add discussion comment, review feedback or testing note |
| `POST` | `/api/v1/projects/:projectId/tasks/:taskId/blockers` | `task:blocker` | Report task blocker (`severity`, `category`) and flag task as blocked |
| `POST` | `/api/v1/projects/:projectId/tasks/:taskId/blockers/:blockerId/resolve` | `blocker:resolve` | Resolve blocker with resolution notes and unblock task |
| `POST` | `/api/v1/projects/:projectId/acceptance-criteria/:criteriaId/verify` | `criteria:verify` | Mark AC `pending` / `passed` / `failed` and sync story completion eligibility |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/analyze-progress` | `sprint:analyze` (rate-limited) | Run AI Sprint Progress Analysis (`on_track`, `at_risk`, `critical`), bottlenecks & recommendations |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/reallocate` | `task:reallocate` (rate-limited) | Generate pending AI Task Reallocation Recommendations across real `ProjectMember`s |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/reallocate/:recommendationId/items/:itemId/decide` | `task:reallocate` | Approve (revalidating task & capacity) or reject an AI task reallocation suggestion |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/complete` | `sprint:complete` | Save immutable completion snapshot, handle incomplete tasks, and archive sprint |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/review` | `sprint:review` (rate-limited) | Generate AI Sprint Review & Retrospective Report |
| `POST` | `/api/v1/projects/:projectId/sprints/:sprintId/review/feedback` | `feedback:create` | Append developer or stakeholder retrospective feedback to Sprint Review |

### AI-Powered Dashboard, Analytics, Forecasting, Risks, Feedback & Reports (Phase 10)
| Method | Endpoint | Access / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/:projectId/analytics/overview` | Member (`analytics:read`) | Get full dashboard summary, 5 progress metrics, burndown, burnup, velocity, CFD, distributions, coverage, deterministic health & forecast |
| `POST` | `/api/v1/projects/:projectId/analytics/snapshots` | Member (`analytics:read`) | Record/upsert daily project/sprint `AnalyticsSnapshot` in configured project timezone |
| `POST` | `/api/v1/projects/:projectId/analytics/analyze` | `project:analyze` (rate-limited) | Run Gemini AI Project Analysis & Delivery Forecast Narrative |
| `GET` | `/api/v1/projects/:projectId/analytics/analyses` | Member (`analytics:read`) | List historical AI project analyses & recommendations |
| `POST` | `/api/v1/projects/:projectId/analytics/analyses/:analysisId/recommendations/:recId/decide` | `recommendation:approve` | Approve or dismiss an advisory AI project recommendation |
| `GET` / `POST` | `/api/v1/projects/:projectId/analytics/risks` | `risk:read` / `risk:manage` | List or manually create project risks |
| `POST` | `/api/v1/projects/:projectId/analytics/risks/generate` | `risk:generate` (rate-limited) | Generate AI risk suggestions (marked pending human review) |
| `PATCH` / `DELETE` | `/api/v1/projects/:projectId/analytics/risks/:riskId` | `risk:manage` | Update status, mitigate, resolve, acknowledge AI suggestion, or delete risk |
| `GET` / `POST` | `/api/v1/projects/:projectId/analytics/feedback` | `feedback:read` / `feedback:create` | List or submit stakeholder & team feedback linked to project artifacts |
| `PATCH` | `/api/v1/projects/:projectId/analytics/feedback/:feedbackId` | `feedback:manage` | Triage feedback status & accept/dismiss AI feedback recommendation |
| `POST` | `/api/v1/projects/:projectId/analytics/feedback/:feedbackId/analyze` | `feedback:analyze` (rate-limited) | Run Gemini AI analysis for duplicate detection, matching reqs/stories & priority |
| `GET` / `POST` | `/api/v1/projects/:projectId/analytics/reports` | `report:read` / `report:generate` | List history or generate archived snapshot report |
| `GET` | `/api/v1/projects/:projectId/analytics/export` | `analytics:export` | Download RFC-4180 CSV export (`tasks`, `stories`, `workload`, `risks`, `feedback`) |

---

## Development Roadmap Summary

1. **Phase 0:** Folder skeleton, SRS, Architecture, DB Design, Roadmap *(Complete)*
2. **Phase 1:** Product Vision, Personas, 45 FRs, 15 NFRs, 12 Epics, 41 Stories, 123 ACs, Backlog, 6-Sprint Plan & RTM *(Complete)*
3. **Sprint 1:** Project Foundation, JWT Auth, Projects & extensible RBAC *(Complete — `US-001` to `US-006`)*
4. **Sprint 2:** Requirement Management (Submission, Search/Filter, Lifecycle & Source Tagging) *(Complete — `US-007` to `US-012`)*
5. **Sprint 3 (Part 1 — AI Requirement Analysis):** Server-side `@google/genai` classification, ambiguity/missing-info detection, clarification tracking & human review *(Complete — `US-013` to `US-017`)*
6. **Sprint 3/4 Next:** Epic, User Story & Acceptance Criteria generation + Product Backlog Management (`US-018` to `US-025`)
6. **Sprint 4:** Epic, User Story & Product Backlog Management (AI Approval & Prioritization)
7. **Sprint 5:** Sprint Planning, Task Management & Kanban Board
8. **Sprint 6:** Traceability Matrix, Stakeholder Feedback, Dashboard, Automated Testing, Security & Cloud Deployment (Vercel / Render / Atlas)
