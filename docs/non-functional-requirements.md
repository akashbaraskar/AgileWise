# AgileWise — Non-Functional Requirements Specification

## 1. Overview

This document defines **15 Non-Functional Requirements** (`NFR-001` through `NFR-015`) governing performance, security, scalability, reliability, usability, maintainability, data integrity, API security, AI response validation, and error handling across AgileWise.

---

## 2. Non-Functional Requirements

### Performance

#### `NFR-001` — REST API Response Latency
- **Category:** Performance
- **Target:** 95% of standard non-AI CRUD REST requests (`/auth`, `/projects`, `/requirements`, `/stories`, `/tasks`, `/backlog`) shall complete in `< 300 ms` under typical single-team concurrency against MongoDB Atlas.
- **Verification:** Measured via Postman response-time assertions and Supertest integration timings.

#### `NFR-002` — Frontend Initial Load & Route Responsiveness
- **Category:** Performance
- **Target:** The production React + Vite build on Vercel shall achieve a Largest Contentful Paint (LCP) `< 2.5 seconds` on standard broadband and render route transitions without blocking UI freezes.
- **Verification:** Vite production bundle analysis and browser DevTools Lighthouse/Network inspection.

---

### Security & API Security

#### `NFR-003` — Password Hashing & Token Security
- **Category:** Security
- **Target:** All user passwords shall be hashed with `bcryptjs` (minimum 10 salt rounds) and never stored or logged in plaintext. JWTs shall be signed with an environment-managed secret (`JWT_SECRET`) and enforce finite expiration (`JWT_EXPIRES_IN`, e.g., `7d`).
- **Verification:** Database inspection confirms hashed `passwordHash` (`select: false`); expired or tampered JWTs return `401 Unauthorized`.

#### `NFR-004` — Project-Level Multi-Tenant Isolation
- **Category:** Security
- **Target:** Every project-scoped API route shall verify both JWT identity (`authenticate`) and active membership in the requested `projectId` (`requireProjectMember`) before checking capability permissions (`authorize`). Cross-project IDs in body or query params must be rejected.
- **Verification:** Automated Supertest RBAC suite testing cross-project access attempts returns `403 Forbidden`.

#### `NFR-005` — Server-Side AI Key Isolation & Transport Hardening
- **Category:** API Security
- **Target:** `GEMINI_API_KEY`, `MONGO_URI`, and `JWT_SECRET` shall reside strictly in backend environment variables (`server/.env` / Render dashboard) and never appear in `client/` bundles, Git history, or error payloads. Express shall enforce CORS origin allowlisting, Helmet security headers, and rate limiting on `/auth` and `/ai` endpoints.
- **Verification:** Production `client/dist` grep check confirms zero secret strings; rate-limiter tests verify `429 Too Many Requests` when thresholds are exceeded.

#### `NFR-006` — Input Validation & Injection Protection
- **Category:** API Security
- **Target:** All request bodies, route params (including MongoDB `ObjectId` format), and query strings shall pass schema validation before reaching controllers. Input sanitization shall prevent NoSQL operator injection (`$gt`, `$ne`) and unsafe HTML/script persistence.
- **Verification:** Negative Postman/Supertest payloads with malformed `ObjectId`s or `$` operators return `400 Bad Request`.

---

### AI Response Validation & Reliability

#### `NFR-007` — Deterministic AI Output Schema Validation
- **Category:** AI Response Validation
- **Target:** All responses returned by the Google Gemini API shall be parsed and validated on the server against a strict JSON schema (verifying `classification`, `ambiguities`, `completenessScore`, `suggestedPriority`, `proposedEpics`, `proposedStories`, and `acceptanceCriteria` field types and enum bounds) before saving to `aianalyses` or returning to the client.
- **Verification:** Unit tests with valid and malformed mocked Gemini responses confirm invalid payloads are rejected cleanly.

#### `NFR-008` — Human-in-the-Loop AI Governance
- **Category:** AI Response Validation
- **Target:** AI analysis executions shall never automatically insert documents into `epics`, `userstories`, `acceptancecriteria`, or `sprints`. Promotion requires an explicit `POST /ai/runs/:runId/approve` request by an authorized `project_owner` or `product_owner`.
- **Verification:** Integration tests confirm `epics` and `userstories` counts remain unchanged immediately after `/analyze` until `/approve` is executed.

#### `NFR-009` — Centralized Error Handling & Safe Diagnostics
- **Category:** Error Handling
- **Target:** All synchronous and asynchronous route errors shall flow through a single Express `errorHandler` middleware returning the standard JSON error envelope (`{ success: false, error: { code, message, details } }`). Stack traces and raw database/provider errors shall be suppressed when `NODE_ENV=production`.
- **Verification:** Error-handling tests confirm `400`, `401`, `403`, `404`, `409`, and `500` responses adhere to the unified envelope.

#### `NFR-010` — AI Timeout & Failure Recovery
- **Category:** Reliability
- **Target:** Gemini API requests shall enforce a bounded timeout (e.g., 30 seconds) and bounded retry on transient failures. If analysis fails, the `aianalyses` log shall record `status = 'failed'` and the parent Requirement's status shall cleanly revert from `analyzing` to `submitted`.
- **Verification:** Mocked timeout/503 Gemini test confirms Requirement does not remain stuck in `analyzing`.

---

### Data Integrity & Scalability

#### `NFR-011` — Referential Integrity & Atomic Backlog Promotion
- **Category:** Data Integrity
- **Target:** Project item codes (`KEY-REQ-N`, `KEY-EP-N`, `KEY-US-N`, `KEY-TSK-N`) shall be unique per project. Multi-document operations (project creation + owner membership; AI proposal approval + `traceabilitylinks` creation; Sprint completion + unfinished story rollover) shall maintain consistent state across collections.
- **Verification:** Integration tests verify unique index enforcement and clean rollback/consistency when partial inputs fail validation.

#### `NFR-012` — Stateless Horizontal Scalability & Indexing
- **Category:** Scalability
- **Target:** The Express backend shall maintain zero in-memory session state (JWT stateless auth) so instances can scale horizontally on Render. All high-frequency MongoDB queries shall use compound indexes leading with `projectId`.
- **Verification:** Mongoose schema index inspection and `explain()` checks on core list queries.

---

### Usability & Maintainability

#### `NFR-013` — Responsive, Role-Aware & Accessible UI
- **Category:** Usability
- **Target:** The React + Tailwind CSS frontend shall render cleanly across desktop (`>= 1280px`) and tablet (`>= 768px`) viewports, provide explicit loading skeletons, empty states, inline validation errors, and confirmation modals for destructive actions, and use semantic HTML/ARIA labels for forms and interactive controls.
- **Verification:** Manual cross-viewport UI verification and React Testing Library accessibility/interaction tests.

#### `NFR-014` — JavaScript-Only Modular Codebase
- **Category:** Maintainability
- **Target:** Both `client/` and `server/` shall use pure JavaScript (`.js` / `.jsx`)—no TypeScript/TSX—organized strictly into the Phase 0 modular folder structure (`routes -> validators -> controllers -> services -> models` and `pages -> components/hooks -> services/context`), passing ESLint rules with zero errors.
- **Verification:** `npm run lint` passes and repository scan confirms zero `.ts`/`.tsx` source files.

#### `NFR-015` — Automated Testability & Audit Observability
- **Category:** Maintainability / Reliability
- **Target:** Critical backend services (auth, RBAC, requirements, mocked Gemini AI parser, sprint lifecycle, traceability) shall have automated Jest + Supertest suites; core UI components shall have Vitest + React Testing Library tests; every AI analysis run shall store latency, model name, and status for troubleshooting.
- **Verification:** CI/local test runners pass (`jest` and `vitest`) alongside complete Postman collection verification.
