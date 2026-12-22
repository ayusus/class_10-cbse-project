# Security Specification — Class 10 Board Prep (Firestore)

## 1. Data Invariants
1. Every private document under `/users/{userId}` and `/users/{userId}/progress/{snapshotId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Every `/users/{userId}/progress/{snapshotId}` document requires its parent `/users/{userId}` document to exist (Master Gate).
3. No PII (`email`, `phone`, `address`) is ever stored inside `/leaderboard/{userId}`.
4. Users can only create, update, or delete their own `/leaderboard/{userId}` entry (`uid == request.auth.uid`), and `list` queries on `/leaderboard` require verified authentication plus a bounded query limit (`request.query.limit <= 100`) and valid schema fields.
5. `uid`, `ownerId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. Every document enforces strict `hasAll` + `hasOnly` on create, `isValid*` + `affectedKeys().hasOnly(...)` on update, numeric ranges, string length caps, map size caps, and ID regex hardening (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return `PERMISSION_DENIED`)
1. **Identity Spoofing on User Create**: Write `/users/alice` as `bob` with `{ uid: "alice", ... }`.
2. **Unverified Email Write**: Write `/users/alice` as `alice` with `email_verified: false`.
3. **Shadow Field Injection (Ghost Field)**: Create `/users/alice` with extra key `isAdmin: true`.
4. **Immutable Field Tampering**: Update `/users/alice` changing `uid` or `createdAt`.
5. **Client Timestamp Forgery**: Create `/leaderboard/alice` with `updatedAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
6. **PII Leak Attempt on Private User Doc**: `get /users/alice` as authenticated user `bob`.
7. **PII Injection into Public Leaderboard**: Create `/leaderboard/alice` including `email: "alice@gmail.com"`.
8. **Score Overflow / Negative Poisoning**: Update `/leaderboard/alice` with `readinessScore: 999999` or `-50`.
9. **Resource Poisoning via Oversized ID**: Write `/users/${"a".repeat(200)}`.
10. **Orphaned Progress Snapshot**: Create `/users/alice/progress/snapshot` before parent `/users/alice` exists.
11. **Oversized Map / Denial of Wallet**: Update `/users/alice/progress/snapshot` with `completedChapters` containing >150 keys.
12. **Unbounded Leaderboard Scrape**: Query `collection(db, "leaderboard")` without a `limit <= 100` clause (or while signed out).
