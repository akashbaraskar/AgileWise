# AgileWise — System & Application Architecture

> **Workflow Update Note:** AgileWise's primary user journey spans all 10 stages of the AI-assisted Agile Requirement Engineering, Planning, Execution & Analytics pipeline:
> **1. Project Info & Team → 2. AI Project Plan → 3. Requirements → 4. Epics → 5. User Stories → 6. Acceptance Criteria → 7. Product Backlog & Prioritization → 8. Sprint Planning & Task Allocation → 9. Kanban Board & Progress Tracking → 10. Dashboard & Analytics** (with **Overview & Traceability** available throughout).
> Sprint 1–3 authentication, project membership RBAC, requirement ingestion, and requirement analysis remain preserved.

## 1. Overall System Architecture

AgileWise uses a **decoupled three-tier MERN architecture** with a **server-side AI orchestration layer**:

1. **Presentation Tier (Client SPA):** Built with React.js (JavaScript), Vite, Tailwind CSS, React Router DOM, Axios, and Lucide React. Hosted on **Vercel**.
2. **Application & AI Orchestration Tier (REST API Server):** Built with Node.js and Express.js (JavaScript). Handles authentication, RBAC authorization, business logic, input validation, traceability graph management, and secure communication with the **Google Gemini API**. Hosted on **Render**.
3. **Persistence Tier (Database):** **MongoDB Atlas** accessed via Mongoose ODM. Stores relational-style references, embedded structures where appropriate, explicit traceability links, and immutable AI audit runs.

```mermaid
flowchart LR
    User["User Browser (PO / PM / Dev / Stakeholder)"] -->|HTTPS / JSON| Client["React + Vite SPA (Vercel)"]
    Client -->|REST API + JWT Bearer| API["Express.js REST API (Render)"]
    API -->|Mongoose ODM| DB["MongoDB Atlas"]
    API -->|HTTPS + Server-Only API Key| Gemini["Google Gemini API"]
```

### Architectural Principles
- **Strict Frontend/Backend Separation:** `client/` and `server/` are independently deployable applications communicating solely over versioned JSON REST APIs (`/api/v1/*`).
- **Zero Client-Side Secrets:** The Gemini API key, JWT secret, and MongoDB URI exist strictly in backend environment variables.
- **Modular Domain Boundaries:** Each AgileWise module maps cleanly to dedicated route, validator, controller, service, and model layers on the server, and dedicated service/hook/component modules on the client.

---

## 2. Frontend Architecture (`client/src/`)

The React application follows a feature-aligned, layered SPA design in pure JavaScript (`.js` / `.jsx`).

| Directory | Responsibility |
| :--- | :--- |
| `assets/` | Static images, SVG icons, brand marks, and global CSS/Tailwind entrypoints. |
| `components/` | Reusable UI primitives (`Button`, `Modal`, `Badge`, `DataTable`, `EmptyState`) and domain components (`RequirementCard`, `AiAnalysisPanel`, `StoryDrawer`, `KanbanColumn`, `TraceabilityTree`). |
| `context/` | Global React Context providers: `AuthContext` (session user, JWT token, login/logout) and `ProjectContext` (active project, current user's project role & resolved permissions). |
| `hooks/` | Custom reusable hooks (`useAuth`, `usePermission`, `useProject`, `useDebounce`, `useAsyncAction`) encapsulating stateful logic and permission checks. |
| `layouts/` | Page shells: `AuthLayout` (centered login/register), `AppLayout` (persistent sidebar, project switcher, topbar, role badge, outlet). |
| `pages/` | Route-level views organized by domain: Dashboard, Projects, Requirements, AI Analysis Review, Epics, Product Backlog, Sprint Planning, Kanban Board, Traceability Matrix, Feedback, and Profile/Settings. |
| `services/` | Axios instance (`apiClient.js` with request JWT injector and response 401/error normalizer) and per-module API wrapper files (`authService.js`, `projectService.js`, `requirementService.js`, etc.). |
| `utils/` | Pure helper functions: date formatting, status/priority badge style maps, permission constants, story-point helpers, and form validation helpers. |

### Frontend Data Flow & Routing Guard Pattern
1. **Route Guards:**
   - `ProtectedRoute`: Checks `AuthContext.isAuthenticated`; redirects unauthenticated users to `/login`.
   - `ProjectRoute`: Ensures an active project is selected and loads the user's membership/permissions from `ProjectContext`.
   - `PermissionGuard`: Component/hook (`can('story:approve')`) that conditionally renders or disables UI actions based on resolved project permissions (always mirrored and enforced on the backend).
2. **HTTP Communication:**
   - Components and pages never call `axios` directly. They call domain `services/*` functions via custom hooks or controlled async handlers, keeping API contracts centralized.

---

## 3. Backend Architecture (`server/`)

The Express API follows a strict **Routes -> Middleware -> Validators -> Controllers -> Services -> Models** pipeline.

| Directory | Responsibility |
| :--- | :--- |
| `config/` | Environment validation (`env.js`), MongoDB Atlas connection (`db.js`), Gemini client factory (`gemini.js`), and CORS/security config (`cors.js`). |
| `routes/` | Express Router definitions mapping HTTP methods + URIs to middleware chains and controller handlers. Mounted under `/api/v1`. |
| `middleware/` | Cross-cutting Express middlewares: `authenticate` (JWT verification), `requireProjectMember`, `authorize(permission)`, `validateRequest`, `rateLimiter`, and centralized `errorHandler`. |
| `validators/` | Request schema validation rules (body, params, query) ensuring clean, typed, bounded inputs before controllers execute. |
| `controllers/` | Thin HTTP adapters: extract validated params/body/user context, invoke `services/*`, and return standardized JSON responses (`200`, `201`, etc.). No raw Mongoose queries in controllers. |
| `services/` | Core business logic, cross-collection transactions/updates, Gemini prompt orchestration, traceability link maintenance, and analytics aggregations. |
| `models/` | Mongoose schemas, virtuals, schema-level validation, hooks, and compound indexes. |
| `utils/` | Shared helpers: `AppError` class, `asyncHandler` wrapper, `apiResponse` formatter, pagination parser, and permission registry. |

### Request Execution Pipeline

```mermaid
flowchart TD
    Req["Incoming HTTP Request"] --> Sec["Helmet / CORS / JSON Parser / Rate Limiter"]
    Sec --> Auth["authenticate (Verify JWT -> req.user)"]
    Auth --> Member["requireProjectMember (Load membership -> req.projectMember)"]
    Member --> RBAC["authorize('permission:key')"]
    RBAC --> Val["validateRequest (Body / Params / Query)"]
    Val --> Ctrl["Controller (Thin HTTP Adapter)"]
    Ctrl --> Svc["Service Layer (Business Logic & AI / Traceability)"]
    Svc --> Model["Mongoose Models (MongoDB Atlas)"]
    Svc -.->|Throws AppError| Err["Centralized errorHandler"]
    Err --> Res["Standard JSON Error Envelope"]
    Ctrl --> Ok["Standard JSON Success Envelope"]
```

---

## 4. Extensible Authorization & RBAC Architecture

To support the initial four roles (**Project Owner**, **Product Owner**, **Developer**, **Stakeholder**) while allowing future custom roles and per-project permission overrides:

1. **Permission-Based Checks (Not Hardcoded Role Strings):**
   - Backend routes check **capability permissions** (e.g., `authorize('requirement:analyze')`, `authorize('sprint:manage')`, `authorize('task:move')`) rather than checking `if (role === 'product_owner')` inline across controllers.
2. **Central Role-to-Permission Registry (`server/utils/permissions.js`):**
   - Maps each built-in role key (`project_owner`, `product_owner`, `developer`, `stakeholder`) to an explicit array of `resource:action` permissions.
3. **Per-Project Membership Document (`projectMembers`):**
   - Stores `{ userId, projectId, role, customPermissions: { allow: [], deny: [] } }`.
   - Effective permissions are computed as: `(RolePermissions ∪ customPermissions.allow) \ customPermissions.deny`.
   - This enables expanding roles (e.g., adding `qa_engineer` or `scrum_master`) or granting project-specific overrides later with zero refactoring of route handlers.

---

## 5. REST API Module Plan

All endpoints are prefixed with `/api/v1`.

### Standard Response Envelopes

**Success Response:**
```json
{
  "success": true,
  "message": "Requirement analyzed successfully",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 45
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": []
  }
}
```

### Endpoint Modules

| Module | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Health** | `/api/v1/health` | `GET /` (service & DB readiness check) |
| **Authentication** | `/api/v1/auth` | `POST /register`, `POST /login`, `GET /me`, `PATCH /me`, `PATCH /change-password` |
| **Projects & Members** | `/api/v1/projects` | `GET /`, `POST /`, `GET /:projectId`, `PATCH /:projectId`, `DELETE /:projectId` (archive), `GET /:projectId/members`, `POST /:projectId/members`, `PATCH /:projectId/members/:memberId`, `DELETE /:projectId/members/:memberId` |
| **Requirements** | `/api/v1/projects/:projectId/requirements` | `GET /`, `POST /`, `GET /:reqId`, `PATCH /:reqId`, `DELETE /:reqId` |
| **AI Analysis** | `/api/v1/projects/:projectId/ai` | `POST /requirements/:reqId/analyze`, `GET /requirements/:reqId/runs`, `POST /runs/:runId/approve` (promote selected Epics/Stories/ACs into backlog) |
| **Epics** | `/api/v1/projects/:projectId/epics` | `GET /`, `POST /`, `GET /:epicId`, `PATCH /:epicId`, `DELETE /:epicId` |
| **User Stories** | `/api/v1/projects/:projectId/stories` | `GET /`, `POST /`, `GET /:storyId`, `PATCH /:storyId`, `DELETE /:storyId` |
| **Acceptance Criteria** | `/api/v1/projects/:projectId/stories/:storyId/criteria` | `GET /`, `POST /`, `PATCH /:acId`, `DELETE /:acId` |
| **Product Backlog** | `/api/v1/projects/:projectId/backlog` | `GET /` (prioritized unscheduled stories), `PATCH /reorder`, `POST /assign-sprint` |
| **Sprints** | `/api/v1/projects/:projectId/sprints` | `GET /`, `POST /`, `GET /:sprintId`, `PATCH /:sprintId`, `POST /:sprintId/start`, `POST /:sprintId/complete` |
| **Tasks & Kanban** | `/api/v1/projects/:projectId/tasks` | `GET /` (filter by `sprintId`, `storyId`, `assigneeId`, `status`), `POST /`, `GET /:taskId`, `PATCH /:taskId`, `PATCH /:taskId/status`, `DELETE /:taskId` |
| **Traceability** | `/api/v1/projects/:projectId/traceability` | `GET /matrix` (full RTM), `GET /coverage` (gaps/orphans), `POST /links`, `DELETE /links/:linkId` |
| **Stakeholder Feedback** | `/api/v1/projects/:projectId/feedback` | `GET /`, `POST /`, `GET /:feedbackId`, `PATCH /:feedbackId/triage`, `POST /:feedbackId/convert` |
| **Dashboard & Analytics** | `/api/v1/projects/:projectId/analytics` | `GET /overview`, `GET /sprint-burndown/:sprintId`, `GET /velocity`, `GET /requirements-health` |

---

## 6. AI Integration Workflow (Google Gemini API)

All AI capabilities execute **exclusively inside `server/services/aiService.js`**.

```mermaid
sequenceDiagram
    actor PO as Product Owner
    participant UI as React Client
    participant API as Express Controller & Service
    participant Gemini as Google Gemini API
    participant DB as MongoDB Atlas

    PO->>UI: Click "Analyze Requirement"
    UI->>API: POST /api/v1/projects/:pid/ai/requirements/:rid/analyze
    API->>DB: Verify RBAC & load Requirement + Project context
    API->>DB: Update Requirement status = 'analyzing'
    API->>Gemini: Send structured prompt + JSON response schema
    Gemini-->>API: Return structured JSON analysis
    API->>API: Validate JSON schema & sanitize fields
    API->>DB: Save immutable AiAnalysis run + update Requirement metadata
    API-->>UI: Return analysis summary, ambiguities, & draft proposals
    PO->>UI: Review, edit & select proposals to promote
    UI->>API: POST /api/v1/projects/:pid/ai/runs/:runId/approve
    API->>DB: Create Epics, UserStories, AcceptanceCriteria & TraceabilityLinks
    API-->>UI: Confirm backlog items created & linked
```

### AI Analysis Output Contract
Every Gemini analysis call requests deterministic structured JSON containing:
1. **`classification`**: `{ primaryType: "functional" | "non_functional" | "mixed", nfrCategories: [...] }`
2. **`extractedItems`**: Normalized functional and non-functional requirement statements.
3. **`ambiguities`**: Array of `{ issue, severity: "high" | "medium" | "low", clarificationQuestion, affectedExcerpt }`.
4. **`completenessScore`**: Numeric `0–100` heuristic score with missing-information notes (e.g., missing error handling, auth constraint, or measurable NFR target).
5. **`suggestedPriority`**: `{ moscow: "must" | "should" | "could" | "wont", rationale }`.
6. **`proposedEpics`**: Candidate Epics, each containing candidate `proposedStories` (*As a / I want / So that*, suggested story points) and `acceptanceCriteria` (*Given / When / Then*).

### Reliability & Guardrails
- **Human-in-the-Loop:** Proposed Epics/Stories/ACs remain inside the `aiAnalyses` record until explicitly approved via `/approve`, preventing AI hallucinations from polluting the active backlog.
- **Schema Validation & Retry:** If Gemini returns invalid JSON or misses required keys, the service performs a bounded retry or marks the `aiAnalyses` run `failed` with diagnostics and reverts Requirement status from `analyzing` to `submitted`.
- **Rate Limiting & Cost Control:** AI endpoints apply stricter per-user/per-project rate limits than standard CRUD endpoints.

---

## 7. Testing & Deployment Architecture

### Testing Strategy
- **API Manual & Contract Testing:** Postman collections organized by module (`Auth`, `Projects`, `Requirements & AI`, `Backlog & Sprints`, `Tasks & Traceability`, `Feedback & Analytics`) using Postman environment variables (`baseUrl`, `token`, `projectId`).
- **Backend Automated Testing:** Jest + Supertest against an isolated test MongoDB database (with mocked Gemini service responses in unit/integration suites so tests run deterministically offline).
- **Frontend Automated Testing:** Vitest + React Testing Library for component behavior, permission guards, and form validation.

### Deployment Topology
- **Frontend (`client/`):** Deployed to **Vercel**. Environment variable: `VITE_API_BASE_URL` pointing to the Render API `/api/v1` URL.
- **Backend (`server/`):** Deployed to **Render** as a Node.js Web Service. Environment variables: `PORT`, `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `CLIENT_ORIGIN`.
- **Database:** **MongoDB Atlas** cluster with IP/network rules configured for Render and local dev, plus dedicated `dev` and `prod` databases.
