# Security Specification — COLD CASE Firestore Rules

## 1. Data Invariants
1. Unauthenticated visitors can read (`/cases/{caseId}`) ONLY documents where `status == 'PUBLICADO'`. Drafts (`RASCUNHO`), review items (`EM_REVISAO`), and archived cases (`ARQUIVADO`) are strictly readable only by verified admins.
2. Confidential culprit solutions (`/cases/{caseId}/vault/{vaultDocId}`) NEVER reside on `/cases/{caseId}` and are strictly readable/writable only by verified admins whose email matches the authorized owner (`egmanoficial@gmail.com` with `email_verified == true`) or `/admins/{uid}`.
3. A vault document cannot exist without an existing parent `/cases/{caseId}` document (`exists(...)`).
4. Purchase-verified star ratings (`/ratings/{ratingId}`) are keyed strictly by the 64-char SHA-256 `codeHash` (`sha256(code + ":" + caseId)`), contain zero plaintext evaluation codes and zero buyer PII, cannot be updated (`update: if false`), and are readable/deletable strictly by verified admins (`isAdmin()`). `create` is permitted ONLY inside an atomic transaction when Firestore Rules verify server-side that `/purchaseCodes/{ratingId}` exists, belongs to `incoming().caseId`, `/cases/{caseId}` is `PUBLICADO` with matching metadata, `/ratings/{ratingId}` does not already exist (single-use), and `/caseRatingSummaries/{caseId}` is atomically updated in the exact same transaction (`existsAfter` + `getAfter`).
5. Public aggregated star summaries (`/caseRatingSummaries/{caseId}`) expose only non-PII `caseId`, `ratingSum`, `ratingCount`, `ratingAverage`, `lastRatingId` (64-char SHA-256 hash), and `updatedAt` for reading (`get`/`list`). Visitors can `create`/`update` ONLY when paired atomically with a new single-use `/ratings/{lastRatingId}` document in the same transaction (`!exists` + `existsAfter` + `getAfter`). Verified admins (`isAdmin()`) can atomically recalculate (`update`/`create` validated against remaining `/ratings`) or `delete` the summary when deleting a rating or purchase code.
6. All client-writable collections enforce strict `hasAll` + `hasOnly` key allowlists, `isValidId()` regex guards, field length bounds, server-enforced `request.time` timestamps, and immutable `createdAt` / `id` fields.
7. Purchase records (`/purchases/{purchaseId}`) and evaluation code uniqueness entries (`/purchaseCodes/{codeHash}`) are strictly readable, listable, writable, and deletable only by verified admins (`isAdmin()`). Clients/visitors have zero read or write access, and plaintext evaluation codes are NEVER stored in Firestore fields or document IDs (only 64-char SHA-256 `codeHash` values).
8. Every purchase must reference an existing `/cases/{caseId}`, enforce atomic batch creation with `/purchaseCodes/{codeHash}` (`existsAfter` + `getAfter`), bind `codeHash` exclusively to `caseId` and `purchaseId`, forbid tampering with financial/hash fields, and allow admin deletion only atomically/cleanly alongside linked code & rating revocation.
9. Public case comments (`/comments/{commentId}`) can be read publicly per case (`caseId is string`) or listed globally by `isAdmin()`, created ONLY by verified Google-signed-in users (`isVerifiedEmail()`) referencing an existing `PUBLICADO` `/cases/{caseId}` with `authorUid == request.auth.uid`, zero email/PII fields, length 2–1000 chars, immutable (`update: if false`), and deletable ONLY by `isAdmin()` or the comment author (`existing().authorUid == request.auth.uid`).

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated user attempts `get` on a `RASCUNHO` case.
2. Unauthenticated user attempts `list` on `/cases` without `where('status', '==', 'PUBLICADO')`.
3. Unauthenticated user or signed-in non-admin attempts `read` on `/cases/{id}/vault/secret`.
4. Signed-in non-admin attempts `create`, `update`, or `delete` on `/cases/{id}`.
5. Signed-in user with unverified email (`email_verified == false`) matching admin email attempts admin write.
6. Signed-in non-admin attempts `create` on `/admins/{theirUid}` (privilege escalation).
7. Admin attempts Shadow Update adding an undocumented field `ghostField: true` or plaintext `evaluationCode` to `/purchases/{id}`.
8. Admin attempts to overwrite `createdAt` during an `update` on `/cases/{id}`.
9. Admin attempts to create `/cases/bad..id/..` with invalid ID characters or >128 chars.
10. Unauthenticated user or non-admin attempts `get`, `list` on `/purchases/{purchaseId}`, `/purchaseCodes/{codeHash}`, or `/ratings/{ratingId}`.
11. Unauthenticated visitor or admin attempts to forge a `/ratings/{codeHash}` with a non-existent or already-used `codeHash`, bind a valid `codeHash` to a different `caseId`, tamper with `ratingSum`/`ratingCount`/`ratingAverage` on `/caseRatingSummaries/{caseId}` without an atomic `/ratings/{lastRatingId}` creation, or `update`/`delete` an existing rating/summary.
12. Admin attempts to create `/purchaseCodes/{plaintextCode}` with a non-SHA256 ID, reuse an existing `codeHash`, or mutate `caseId`/`codeHash`/`amountPaidKz` after creation.
13. Unauthenticated user attempts `create` on `/comments/{commentId}`, or signed-in non-admin attempts to spoof `authorUid`, attach `authorEmail` / >1000 chars, comment on a `RASCUNHO` case, `update` a comment, or `delete` another user's comment.
