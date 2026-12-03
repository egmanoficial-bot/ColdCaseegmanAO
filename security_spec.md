# Security Specification — COLD CASE Firestore Rules

## 1. Data Invariants
1. Unauthenticated visitors can read (`/cases/{caseId}`) ONLY documents where `status == 'PUBLICADO'`. Drafts (`RASCUNHO`), review items (`EM_REVISAO`), and archived cases (`ARQUIVADO`) are strictly readable only by verified admins.
2. Confidential culprit solutions (`/cases/{caseId}/vault/{vaultDocId}`) NEVER reside on `/cases/{caseId}` and are strictly readable/writable only by verified admins whose email matches the authorized owner (`egmanoficial@gmail.com` with `email_verified == true`) or `/admins/{uid}`.
3. A vault document cannot exist without an existing parent `/cases/{caseId}` document (`exists(...)`).
4. Visitor star ratings (`/cases/{caseId}/ratings/{voterId}`) contain zero PII, require `stars` to be an integer between `1` and `5`, require the parent case to exist and be `'PUBLICADO'`, and prohibit `update` or `delete` by non-admins to enforce 1 vote per `voterId`.
5. All writes enforce strict `hasAll` + `hasOnly` key allowlists, `isValidId()` regex guards, field length bounds, server-enforced `request.time` timestamps, and immutable `createdAt` / `id` fields.
6. Purchase records (`/purchases/{purchaseId}`) and evaluation code uniqueness entries (`/purchaseCodes/{codeHash}`) are strictly readable, listable, and writable only by verified admins (`isAdmin()`). Clients/visitors have zero read or write access, and plaintext evaluation codes are NEVER stored in Firestore fields or document IDs (only 64-char SHA-256 `codeHash` values).
7. Every purchase must reference an existing `/cases/{caseId}`, enforce atomic batch creation with `/purchaseCodes/{codeHash}` (`existsAfter` + `getAfter`), bind `codeHash` exclusively to `caseId` and `purchaseId`, and forbid deletion or tampering with financial/hash fields.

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
10. Unauthenticated user or non-admin attempts `get`, `list`, or `create` on `/purchases/{purchaseId}` or `/purchaseCodes/{codeHash}`.
11. Admin attempts to create `/purchases/{purchaseId}` referencing a non-existent `caseId`, negative `amountPaidKz`, or without an atomic `/purchaseCodes/{codeHash}` write.
12. Admin attempts to create `/purchaseCodes/{plaintextCode}` with a non-SHA256 ID, reuse an existing `codeHash`, or mutate `caseId`/`codeHash`/`amountPaidKz` after creation.
