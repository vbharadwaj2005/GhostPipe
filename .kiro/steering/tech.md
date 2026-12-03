---
inclusion: always
---

# Technology Stack & Constraints

- **Language**: TypeScript 5.x with `"strict": true` (never use `any`; use `unknown` + type guards or Zod).
- **UI**: React 19, Vite, Tailwind CSS, `@xyflow/react` for the visual node canvas, `lucide-react` for icons.
- **Data & Parsing**: `fast-xml-parser` for RSS/Atom/XML parsing; `lz-string` for shareable URL-hash graph serialization.
- **Testing**: `vitest` + `fast-check` for Property-Based Testing (PBT).
- **Backend Proxy**: Single Vercel serverless function at `api/proxy.ts`. Must enforce SSRF protections (reject private IPv4/IPv6/localhost, non-HTTP(S) schemes), 8-second timeout, and 2MB response cap.
- **Security**: Never use `eval`, `new Function`, or unsanitized `dangerouslySetInnerHTML` when rendering external RSS/JSON item titles or descriptions.
- **Package Manager**: `npm` (keep dependencies minimal and fast to install).
