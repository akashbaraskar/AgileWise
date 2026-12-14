# AgileWise — REST API Documentation Overview (`/api/v1`)

All endpoints return standardized JSON envelopes (`{ success: true, message, data }` or `{ success: false, error: { code, message, details } }`). Protected endpoints require `Authorization: Bearer <jwt>`, verified via `authenticate`, `requireProjectMember`, `authorize('resource:action')`, and Zod `validateRequest`.

See complete endpoint tables by phase inside the root [README.md](../README.md#implemented-rest-api-endpoints-sprint-13--apiv1), covering:
- **Health & Auth:** `/health`, `/auth/{register,login,logout,me,change-password}`
- **Projects & RBAC:** `/projects`, `/projects/generate-plan`, `/projects/:projectId/members`
- **Planning & RE (Stages 2–6):** `/plan`, `/requirements`, `/ai`, `/epics`, `/stories`, `/acceptance-criteria`
- **Backlog & Sprints (Stages 7–8):** `/backlog`, `/sprints`, `/tasks`
- **Kanban Execution & QA (Stage 9):** `/sprints/:sprintId/{board,analyze-progress,reallocate,complete,review}`, `/tasks/:taskId/{details,move,execution,effort,comments,blockers}`, `/acceptance-criteria/:criteriaId/verify`
- **Dashboard & Governance (Stage 10):** `/analytics/{overview,snapshots,analyze,analyses,risks,feedback,reports,export}`
- **Workflow & Traceability:** `/workflow/{progress,traceability}`
