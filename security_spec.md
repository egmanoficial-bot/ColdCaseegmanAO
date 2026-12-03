# Security Specification — COLD CASE Firestore Rules

## 1. Data Invariants
1. Unauthenticated visitors can read (`/cases/{caseId}`) ONLY documents where `status == 'PUBLICADO'`. Drafts (`RASCUNHO`), review items (`EM_REVISAO`), and archived cases (`ARQUIVADO`) are strictly readable only by verified admins.
2. Confidential culprit solutions (`/cases/{caseId}/vault/{vaultDocId}`) NEVER reside on `/cases/{caseId}` and are strictly readable/writable only by verified admins whose email matches the authorized owner (`egmanoficial@gmail.com` with `email_verified == true`) or `/admins/{uid}`.
3. A vault document cannot exist without an existing parent `/cases/{caseId}` document (`exists(...)`).
4. Visitor star ratings (`/cases/{caseId}/ratings/{voterId}`) contain zero PII, require `stars` to be an integer between `1` and `5`, require the parent case to exist and be `'PUBLICADO'`, and prohibit `update` or `delete` by non-admins to enforce 1 vote per `voterId`.
5. All writes enforce strict `hasAll` + `hasOnly` key allowlists, `isValidId()` regex guards, field length bounds, server-enforced `request.time` timestamps, and immutable `createdAt` / `id` fields.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated user attempts `get` on a `RASCUNHO` case.
2. Unauthenticated user attempts `list` on `/cases` without `where('status', '==', 'PUBLICADO')`.
3. Unauthenticated user or signed-in non-admin attempts `read` on `/cases/{id}/vault/secret`.
4. Signed-in non-admin attempts `create`, `update`, or `delete` on `/cases/{id}`.
5. Signed-in user with unverified email (`email_verified == false`) matching admin email attempts admin write.
6. Signed-in non-admin attempts `create` on `/admins/{theirUid}` (privilege escalation).
7. Admin attempts Shadow Update adding an undocumented field `ghostField: true` to `/cases/{id}`.
8. Admin attempts to overwrite `createdAt` during an `update` on `/cases/{id}`.
9. Admin attempts to create `/cases/bad..id/..` with invalid ID characters or >128 chars.
10. Visitor attempts to submit rating `stars: 6` or `stars: "5"` or add extra field `comment: "<script>"` on `/cases/{id}/ratings/{voterId}`.
11. Visitor attempts to `update` an existing rating at `/cases/{id}/ratings/{voterId}` to change or inflate score.
12. Visitor attempts to create a rating on a `RASCUNHO` case or non-existent case.
