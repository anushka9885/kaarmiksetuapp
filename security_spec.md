# Security Specification for KaarmikSetu Firestore Rules

## 1. Data Invariants
1. Every document in `/users/{userId}` must belong to `request.auth.uid` on create (`uid == request.auth.uid`), with `role` restricted to `'worker'` or `'customer'`, and immutable `uid`, `role`, and `createdAt` after creation.
2. Personal PII (`email`, customer `phone`) is strictly isolated in `/users/{userId}/private/{docId}` and is never readable by other non-admin users; completed worker profiles (`role == 'worker'`) may expose a service contact `phone` (`<= 20` chars) for authenticated customer calling.
3. Unverified emails (`email_verified != true`) cannot perform writes.
4. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
5. No client may create, update, or delete `/admins/{userId}` documents.
6. Every document ID path variable must satisfy `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
7. Every `/messages/{messageId}` document must have `id == messageId`, `senderId == request.auth.uid`, `senderId != receiverId`, `createdAt == request.time`, and may only be read (`get`/`list`) by `senderId`, `receiverId`, or an admin.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Create**: Creating `/users/victimUid` with `uid: "victimUid"` while signed in as `attackerUid` -> `PERMISSION_DENIED`.
2. **Role Escalation on Create**: Creating `/users/attackerUid` with `role: "admin"` -> `PERMISSION_DENIED`.
3. **Self-Role Switch on Update**: Updating `/users/attackerUid` from `role: "customer"` to `role: "worker"` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Creating `/users/attackerUid` or `/messages/m1` with extra field `isAdmin: true` or `verifiedBadge: true` -> `PERMISSION_DENIED`.
5. **PII Leak (Read Another User's Private Contact)**: Reading `/users/victimUid/private/contact` as `attackerUid` -> `PERMISSION_DENIED`.
6. **Blanket User or Message List Scrape**: Listing `/users` for non-worker customer profiles or listing `/messages` without `senderId`/`receiverId` matching `request.auth.uid` as `attackerUid` -> `PERMISSION_DENIED`.
7. **Unverified Email Write**: Creating/updating `/users/attackerUid` or `/messages/m1` when `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
8. **Timestamp Backdating**: Creating `/users/attackerUid` or `/messages/m1` with `createdAt` set to a client-chosen past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable CreatedAt / Message Tampering**: Updating `/users/attackerUid` and altering `createdAt`, or updating `/messages/m1` -> `PERMISSION_DENIED`.
10. **Denial-of-Wallet Oversized String**: Writing a 5,000-char `name`, `description`, or message `text` (> maxLength) -> `PERMISSION_DENIED`.
11. **Path ID Poisoning**: Creating `/users/../../admins/attacker` or a 200-char doc ID -> `PERMISSION_DENIED`.
12. **Message Sender Spoofing / Cross-Party Read**: Creating `/messages/m1` with `senderId: "victimUid"` or reading `/messages/m1` where `request.auth.uid` is neither `senderId` nor `receiverId` -> `PERMISSION_DENIED`.

