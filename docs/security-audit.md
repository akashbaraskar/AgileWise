# AgileWise — Security Audit Report (Phase 11)

## 1. Audit Summary & Resolved Findings
| Severity | Finding | Resolution Status | Details |
| :--- | :--- | :--- | :--- |
| **Critical** | Real credentials (`MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`) found in `server/.env.example` | **Resolved** (Rotate creds manually) | Replaced all secrets in `server/.env.example` with safe placeholders; `.gitignore` keeps `.env` files untracked. User must rotate exposed Atlas password, JWT secret, and Gemini key. |
| **High** | `validateRequest` silently skipped `kanbanValidator.js` & `analyticsValidator.js` schemas (`z.object({ params, body })` shape mismatch) | **Resolved** | Updated `server/middleware/validateRequest.js` to unpack both `{ params, query, body }` maps and `ZodObject.shape`, and added deep Mongo `$`-operator stripping. Verified in `e2e_security_perf.test.js`. |
| **High** | Missing Express `trust proxy` setting for Render reverse proxy | **Resolved** | Enabled `app.set('trust proxy', 1)` in `server/app.js` so `express-rate-limit` tracks real client IPs behind Render. |
| **Medium** | Unused `jest` dependency & dev-only `nodemon` inside production `dependencies` caused 19 moderate `npm audit` findings | **Resolved** | Uninstalled unused `jest`, moved `nodemon` to `devDependencies`, added `compression` in `server/package.json`. Production server dependencies (`npm audit --omit=dev`) and `client` have 0 known vulnerabilities. |
| **Medium** | Stakeholder users could view individual team member emails & capacity metrics on analytics overview | **Resolved** | Redacted private per-member workload array and emails for `stakeholder` accounts in `analyticsService.js` while retaining aggregate role metrics. |

## 2. Security Controls Verified
- **Authentication:** `bcryptjs` password hashing, stateless JWT signed via `env.jwtSecret` (`jwtExpiresIn` default `7d`), active account re-check on every request in `authenticate`, rate-limited `/auth` (`25` reqs / 15m in non-test).
- **Bearer Token Tradeoff Note:** Tokens are stored in browser `localStorage` with `Bearer` authorization header and `401` interceptor cleanup. All JSX renders escaped text safely without `dangerouslySetInnerHTML` to mitigate XSS risk.
- **Authorization:** 100% server-side capability enforcement via `requireProjectMember` + `authorize('resource:action')` (`permissions.js`), plus workflow-level role checks preventing Developers from bypassing review/QA (`in_review -> testing -> done`), resolving blockers, or approving AI recommendations.
- **API Hardening:** `helmet()`, strict allowlisted `corsOptions`, `1mb` JSON payload cap, Zod schema sanitization, `$`-operator key stripping, and production stack-trace suppression in `errorHandler.js`.
- **Gemini AI Isolation:** `GEMINI_API_KEY` exists solely on the server; user inputs wrapped inside XML delimiters as untrusted data; Zod schema validation rejects malformed outputs before DB persistence.

## 3. Remaining Security Notes
- Rotate the MongoDB Atlas credentials, JWT secret, and Gemini API key that had previously been saved inside `server/.env.example`.
- `server` retains 2 moderate `npm audit` findings solely inside the dev-only watcher `nodemon` (`minimatch`); production runtime (`npm ci --omit=dev`) has **0** vulnerabilities.
