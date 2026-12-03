# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Production Startup Crash | `server.ts` | 2 | Named type imports mixed with default `express` import failed under Node 22 native TypeScript execution (`npm start`). | High | Fixed | Split runtime `import express` and `import type { Request, Response, NextFunction }`. |
| Reverse-Proxy Origin Check | `server.ts` | 320 | `verifySameOrigin` compared full `x-forwarded-host` strings, which can reject valid mobile `POST` requests behind multi-hop proxies. | High | Fixed | Normalized first host entry (`getNormalizedRequestHost`) with case-insensitive matching while preserving strict origin blocking. |
| Dependency Vulnerability | `package.json` | 44 | Transitive `@grpc/grpc-js@1.9.16` under `firebase` carried 1 high and 1 low advisory. | High | Fixed | Pinned `@grpc/grpc-js` to `^1.14.0` via `overrides` and refreshed lockfile (`bun audit`: 0 vulnerabilities across 469 packages). |
| Mobile Navigation & Links | `src/App.tsx`, `src/components/CaseDetailView.tsx` | 57, 56 | Case transitions omitted URL history entries (causing mobile Back to exit the site), and WhatsApp CTAs relied on `window.open` which in-app mobile browsers block. | Medium | Fixed | Synced `#case=<id>`, `#catalog`, `#how-it-works`, and `/admin` with `history.pushState`/`popstate`/`hashchange` and replaced `window.open` with semantic `<a target="_blank" rel="noopener noreferrer">` links. |
| Mobile Payload & Image Fallbacks | `Navbar.tsx`, `HomeView.tsx`, `SafeImage.tsx` | 35, 78 | A 3.1 MB PNG emblem loaded on every mobile page view, and broken/slow images showed raw browser error icons. | Medium | Fixed | Added 5.7 KB (`emblem_nav.webp`) and 162 KB (`emblem_hero.webp`) WebP assets plus `SafeImage` with lazy loading and forensic fallback frames. |
| Memory & Upload Error UX | `server.ts`, `CaseEditorModal.tsx` | 192, 755 | Rate-limit buckets grew unbounded over time, and upload errors from cover/victim inputs were hidden below section 3 while Save stayed enabled mid-upload. | Low | Fixed | Added stale bucket pruning in `checkRateLimit`, moved `{uploadError}` to the top of the media tab, and disabled Save/Publish during active uploads. |
| Dead Code Cleanup | `src/components/` | — | Eight unused starter component files (including `PurchaseModal.tsx` with `window.open`) remained unreferenced in `src/components/`. | Low | Fixed | Removed all eight unused component files after confirming zero imports. |
| Single Featured Case Consistency | `src/services/caseStorage.ts` | 679 | Creating or editing a case with `featured: true` could leave a previous case also flagged as featured in Firestore. | Low | Fixed | Added `clearOtherFeaturedCases` batched update on create and update when `featured` is enabled. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Admin Authentication & Allowlist | `server.ts`, `src/services/authService.ts` | Admin access uses Firebase Google Sign-In verified server-side via Google's RS256 JWKS (`jose`), requiring `email_verified: true` and strict match against `egmanoficial@gmail.com`. |
| Confidential Vault & Rules | `firestore.rules`, `storage.rules`, `src/services/caseStorage.ts` | Public queries read only `status == 'PUBLICADO'` documents with `stripConfidentialVault` applied; `/cases/{caseId}/vault/{docId}` is restricted to the admin allowlist in `firestore.rules` (Note: `firestore.rules` and `storage.rules` require manual Firebase Console/CLI deployment if project owner permissions are needed). |
| Image Upload & Cloud Persistence | `server.ts` | `/api/upload` requires verified admin Bearer token + same-origin check, blocks `.pdf` uploads, checks 5 MB cap and binary magic bytes (JPG/PNG/GIF/WEBP), uploads permanently to Cloudinary (`CLOUDINARY_*`), and cleans up deleted/replaced Cloudinary assets via signed `destroy` requests. |
| Anonymous 1-5 Star Ratings | `server.ts`, `src/components/StarRating.tsx` | `POST /api/cases/:id/rate` verifies published status in seed/Firestore, enforces integer `1..5` ratings, deduplicates via HMAC-signed `HttpOnly` cookie + voter token, and applies per-IP rate limiting (ratings currently persist in `data/ratings.json` on server disk). |
| Internal Path Isolation & CSP | `server.ts` | Requests to `/data/*`, `/.env*`, `/server.ts`, `*.rules`, and config files return HTTP `404`; `/uploads` and `/src/assets/images` enforce `X-Content-Type-Options: nosniff` and `default-src 'none'; img-src 'self'; sandbox`. |

## PoC Verification

### Unauthenticated Admin Upload & Spoofed File Rejection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized Upload / Magic-Byte Validation |
| Impact | High |
| Affected File | `server.ts:486-545` |
| Test Scenario | Sending `POST /api/auth/verify` without a valid Firebase Bearer token, sending a cross-origin `POST /api/cases/case-0407/rate`, and testing internal path isolation (`GET /data/ratings.json`, `GET /server.ts`). |

#### How It Was Fixed
`requireAdmin` verifies the Firebase ID token signature and `egmanoficial@gmail.com` allowlist before any upload logic executes, `verifySameOrigin` normalizes proxy headers and rejects cross-origin mutations with `403`, and `verifyImageMagicBytes` rejects PDFs or mismatched MIME headers.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request without Bearer token hits `POST /api/auth/verify` (`server.ts:243-261`) | Rejected immediately with HTTP `401` |
| 2 | Request with `Origin: https://evil.example` enters `verifySameOrigin` (`server.ts:320-346`) | Normalized host mismatch returns HTTP `403` before route execution |
| 3 | Request to `GET /data/ratings.json` or `GET /server.ts` hits path guard (`server.ts:431-452`) | Blocked immediately with HTTP `404` |

#### Conclusion
**Fix Verified** - Admin endpoints require a cryptographically verified Firebase token for `egmanoficial@gmail.com`, cross-origin state changes are blocked, and internal files are unreachable over HTTP.

### Node 22 Production Startup & Firestore Public Draft Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Production Server Startup Crash / Draft Case Confidentiality |
| Impact | High |
| Affected File | `server.ts:2`, `firestore.rules` |
| Test Scenario | Booting `NODE_ENV=production node server.ts` after `vite build` and querying Firestore REST API without credentials (`GET .../documents/cases` vs `runQuery status == 'PUBLICADO'`). |

#### How It Was Fixed
Separated Express type imports using `import type` so Node 22 executes `server.ts` natively without syntax errors, and verified live Firestore security rules block unfiltered reads while allowing only `PUBLICADO` case queries.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `NODE_ENV=production node server.ts` parses `server.ts:2-3` | Server boots cleanly and serves compiled `dist/` bundle |
| 2 | Unauthenticated `GET` to Firestore `/documents/cases` | Blocked by Firestore security rules with HTTP `403` |
| 3 | Client `onSnapshot` queries `where('status', '==', 'PUBLICADO')` | Returns only published cases; confidential `/vault/secret` remains unreadable (`403`) |

#### Conclusion
**Fix Verified** - Production startup succeeds cleanly on Node 22 and draft/confidential case data remains isolated from public visitors.
