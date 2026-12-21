# Security Specification: Zayro Studio (User Profile Memory)

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `/users/{userId}` stores the user's `email` (PII) and personal profile memory. Only the authenticated, email-verified user whose `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their document. `allow list` is explicitly denied (`false`) to prevent scraping.
2. **Identity Integrity**: `incoming().uid` MUST equal `request.auth.uid` and `userId` on create, and remain immutable on update. `email` and `joinDate` are immutable after creation.
3. **Temporal Integrity**: `joinDate` on create and `updatedAt` on create/update MUST equal `request.time`.
4. **Volumetric & Type Bounds**:
   - `userId` matches `^[a-zA-Z0-9_\-]+$` and `size() <= 128`.
   - `username` is a string with `size() >= 2 && size() <= 32`.
   - `email` is a string with `size() >= 3 && size() <= 120`.
   - `bio` is a string with `size() <= 280`.
   - `trophies` is a list with `size() <= 20` (and element 0 checked as string when non-empty).
   - `savedVideoIds` is a list with `size() <= 50` (and element 0 checked as string when non-empty).
   - `downloadedPackIds` is a list with `size() <= 100` (and element 0 checked as string when non-empty).
   - Numeric counters (`xp`, `downloadsCount`, `messagesSentCount`, `bestMiniGameScore`) are bounded numbers (`>= 0` and reasonable upper limits).
5. **No Shadow Fields**: Strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on named action updates.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous client attempts `get /users/user123`.
2. **Cross-User Read (PII Leak)**: Signed-in `userA` attempts `get /users/userB`.
3. **Collection List Scraping**: Signed-in `userA` attempts `list /users`.
4. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts `create /users/userA`.
5. **Identity Spoofing**: Signed-in `userA` attempts `create /users/userA` with `{ "uid": "userB", ... }`.
6. **Shadow Field Injection (Privilege Escalation)**: `userA` creates profile with extra field `{ "isAdmin": true }`.
7. **ID Poisoning**: `userA` attempts `create /users/userA$$bad!id` violating `^[a-zA-Z0-9_\-]+$`.
8. **Client Timestamp Forgery**: `userA` creates profile with `joinDate` set to a fake past timestamp instead of `request.time`.
9. **Immutable Field Mutation**: `userA` updates `joinDate` or `email` or `uid` after creation.
10. **Bio Denial-of-Wallet Overflow**: `userA` updates `bio` with a 5,000-character string (`> 280`).
11. **Unbounded Array Injection**: `userA` updates `trophies` with 25 elements (`> 20`) or non-string first element `[123]`.
12. **Negative/Overflow Metric Tampering**: `userA` updates `xp` to `-500` or `999999999` (`> 1000000`).
