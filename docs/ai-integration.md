# AgileWise — AI Integration Architecture (`@google/genai`)

- **Strict Backend Isolation:** All Gemini calls execute exclusively on the backend (`server/config/gemini.js`, `server/services/ai/aiClient.js`, `server/services/ai/generationRunner.js`) using `@google/genai` and `GEMINI_MODEL`. Zero credentials or `VITE_` secrets exist on the client.
- **Prompt Injection Defense:** Every prompt builder (`server/services/ai/promptTemplates.js`) isolates user-submitted titles, descriptions, and stakeholder feedback inside XML delimiter tags (`<project_context>`, `<feedback_item>`, etc.) with explicit instructions treating contents strictly as untrusted data.
- **Reliability & Safeguards:**
  - `validateGeminiConfig()` rejects unconfigured servers cleanly with `503 AI_NOT_CONFIGURED`.
  - Timeout via AbortController (`GEMINI_TIMEOUT_MS`), normalized rate-limit (`429 AI_PROVIDER_RATE_LIMIT`) & timeout (`504 AI_TIMEOUT`), duplicate request lock (`409 GENERATION_IN_PROGRESS`), strict Zod JSON schema enforcement (`502 AI_INVALID_RESPONSE`), and full `AIGenerationLog` audit persistence.
  - All AI outputs (plans, backlog priorities, reallocations, risk suggestions, feedback triage, project recommendations) require authorized human review/approval before altering active sprint scopes or backlog records.
