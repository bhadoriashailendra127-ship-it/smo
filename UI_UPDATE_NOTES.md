# AURA SMO UI update notes

## Included
- Reorganised the navigation into six collapsible operator-oriented groups: Infrastructure Management, xNF Management, Jobs Management, RAN Management, AI/Assurance/Governance, and Administration.
- Added a category icon, per-page icon, and accessible expand/collapse chevrons. The active category opens automatically when a route is selected; other categories can be opened or closed independently.
- Changed the navigation rail to a clean light surface with clear nested menu hierarchy, based on the supplied reference image (without copying its background treatment).
- Applied a subtle purple-to-cyan ambient gradient to the application background while retaining the existing light/dark theme switch and component styling.
- Added the requested demo-only sign-in fallback: `smo` / `Smo@2026Aura`. The application still attempts the existing `/auth/login` endpoint first. Only if that request fails and the exact demo credentials were entered does it create a local SMO_ADMIN demo session and navigate to `/`.
- When the demo session is remembered, it survives a page refresh in the current browser session. Sign out clears it.

## Backend compatibility
- No API client, endpoint path, request payload, response mapping, fetch/POST/PATCH logic, or backend contract was changed.
- The local demo fallback does not create a backend token and therefore is for UI demonstration only. Backend-protected operations may still fail when the backend is unavailable; live data and write operations continue to use the existing API integration.
- Any credentials other than the exact demo pair continue to use backend authentication and display its error.

## Run
```bash
npm ci
npm run dev
```

Production build / typecheck:
```bash
npm run build
```
