# Security Specification — COLD CASE Firestore Rules

## 1. Data Invariants
1. Unauthenticated visitors can read (`/cases/{caseId}`) ONLY documents where `status == 'PUBLICADO'`. Drafts (`RASCUNHO`), review items (`EM_REVISAO`), and archived cases (`ARQUIVADO`) are strictly readable only by verified admins.
2. Confidential culprit solutions (`/cases/{caseId}/vault/{vaultDocId}`) NEVER reside on `/cases/{caseId}` and are strictly readable/writable only by verified admins whose email matches the authorized owner (`egmanoficial@gmail.com` with `email_verified == true`) or `/admins/{uid}`.
3. A vault document cannot exist without an existing parent `/cases/{caseId}` document (`exists(...)`).
4. Google-verified star ratings (`/ratings/{ratingId}`) are keyed strictly by `<caseId>__<authorUid>`, contain zero buyer email/PII, enforce `authorUid == request.auth.uid` and `isVerifiedEmail()`, allow 1 rating per verified Google user per case, allow that user to update their own rating (`rating`, `authorName`, `updatedAt`) atomically alongside `/caseRatingSummaries/{caseId}`, and are listable/deletable strictly by verified admins (`isAdmin()`). Both `create` and `update` require `/cases/{caseId}` to be `PUBLICADO` and atomically update `/caseRatingSummaries/{caseId}` in the same Firestore transaction (`existsAfter` + `getAfter`).
5. Public aggregated star summaries (`/caseRatingSummaries/{caseId}`) expose only non-PII `caseId`, `ratingSum`, `ratingCount`, `ratingAverage`, `lastRatingId`, and `updatedAt` for reading (`get`/`list`). Verified Google users can `create`/`update` ONLY when paired atomically with their own `/ratings/{caseId}__<uid>` create (`ratingCount + 1`, `ratingSum + newRating`) or update (`ratingCount` unchanged, `ratingSum - oldRating + newRating`) in the exact same transaction. Verified admins (`isAdmin()`) can atomically recalculate (`update`/`create` validated against remaining `/ratings`) or `delete` the summary when deleting a rating.
6. All client-writable collections enforce strict `hasAll` + `hasOnly` key allowlists, `isValidId()` regex guards, field length bounds, server-enforced `request.time` timestamps, and immutable `createdAt` / `id` / `authorUid` fields.
7. Purchase records (`/purchases/{purchaseId}`) and legacy code hashes (`/purchaseCodes/{codeHash}`) are strictly readable, listable, writable, and deletable only by verified admins (`isAdmin()`). Clients/visitors have zero read or write access.
8. Public case comments (`/comments/{commentId}`) can be read publicly per case (`caseId is string`) or listed globally by `isAdmin()`, created ONLY by verified Google-signed-in users (`isVerifiedEmail()`) referencing an existing `PUBLICADO` `/cases/{caseId}` with `authorUid == request.auth.uid`, zero email/PII fields, length 2–1000 chars, immutable (`update: if false`), and deletable ONLY by `isAdmin()` or the comment author (`existing().authorUid == request.auth.uid`).
9. Case documents (`/cases/{caseId}`) enforce the 12-value `category` allowlist, 6-value `difficulty` allowlist (`Fácil`, `Normal`, `Intermédio`, `Difícil`, `Extremo`, `Pericial`), bounded optional `victims` list (0..100 entries with validated fields for multi-victim or victimless investigations), and integer player range `1 <= minPlayers <= maxPlayers <= 100`.
10. Anonymous analytics telemetry (`/analyticsSessions/{sessionId}` and `/analyticsCaseVisits/{visitId}`) stores zero PII, enforces strict schema validation, monotonic counter progression, Master Gate linking (`analyticsCaseVisits` requires existing parent `analyticsSessions` with matching `visitorId` and existing `PUBLICADO` `/cases/{caseId}`), and strictly restricts all `read` (`get` and `list`) and `delete` access to `isAdmin()`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated user attempts `get` on a `RASCUNHO` case.
2. Unauthenticated user attempts `list` on `/cases` without `where('status', '==', 'PUBLICADO')`.
3. Unauthenticated user or signed-in non-admin attempts `read` on `/cases/{id}/vault/secret`.
4. Signed-in non-admin attempts `create`, `update`, or `delete` on `/cases/{id}`.
5. Signed-in user with unverified email (`email_verified == false`) matching admin email attempts admin write or star rating.
6. Signed-in non-admin attempts `create` on `/admins/{theirUid}` (privilege escalation).
7. Unauthenticated user attempts `create` or `update` on `/ratings/{ratingId}`.
8. Signed-in Google user attempts to create `/ratings/{caseId}__otherUid` or a custom ID (`rating-2`) to bypass the 1-vote-per-user-per-case limit.
9. Signed-in Google user attempts to update another user's `/ratings/{caseId}__otherUid` or modify `authorUid`, `caseId`, or `createdAt` on their own rating.
10. Signed-in Google user attempts to update `/caseRatingSummaries/{caseId}` without atomically creating/updating their own `/ratings/{caseId}__{uid}` or tries to inflate `ratingCount` / `ratingSum`.
11. Unauthenticated user or non-admin attempts `get` or `list` on `/ratings`, `/purchases`, `/analyticsSessions`, or `/analyticsCaseVisits`.
12. Visitor attempts to decrement `durationSec`/`pageViews`, mutate `visitorId`/`createdAt`, attach unknown shadow keys to `analyticsSessions`, or create `analyticsCaseVisits` for a non-existent session or unpublished `RASCUNHO` case.
