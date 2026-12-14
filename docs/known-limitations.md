# AgileWise — Known Limitations & Future Enhancements

1. **Authentication Token Storage Tradeoff:** Uses Bearer JWT in browser `localStorage` (`agilewise_token`) with CORS origin allowlisting and strict XSS output escaping rather than cross-domain HttpOnly cookies. Moving to HttpOnly cookies requires SameSite=None + CSRF token plumbing across separate Vercel/Render domains.
2. **Real-Time Multi-User Sync:** Kanban Board and Analytics refresh on user actions and navigation rather than WebSocket push subscriptions.
3. **In-Memory Rate Limiting:** `express-rate-limit` uses default per-instance memory store. Horizontally scaling multiple Render dynos later would benefit from a Redis rate-limit store.
4. **Live Gemini Integration Quota:** Automated tests validate schemas and error recovery using controlled Gemini test adapters; live AI responses depend on valid `GEMINI_API_KEY` and quota limits on Google AI Studio.
5. **Cloud Deployment Pending Account Auth:** Configuration artifacts (`render.yaml`, `client/vercel.json`, `.github/workflows/ci.yml`) are ready, while actual Render/Vercel/Atlas provisioning requires interactive account login.
