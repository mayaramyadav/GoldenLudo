# Loodu Royale Firestore Security Specification

## 1. Data Invariants
1. **PII & Profile Isolation**: `/users/{uid}` is strictly readable and writable only by the authenticated owner (`request.auth.uid == uid`). Listing `/users` is forbidden.
2. **Public Non-PII Leaderboard**: `/leaderboard/{uid}` stores zero PII (no email, phone, address). List queries strictly require `resource.data.isPublic == true`. Writes require `request.auth.uid == uid` and verified email.
3. **Multiplayer Room Integrity**: `/rooms/{roomId}` uses a strict 6-char alphanumeric ID matching `code`. `players` and `playerUids` are strictly bounded (`<= 4`). Terminal rooms (`status == 'finished'`) cannot be mutated.
4. **Immutable Ownership & Timestamps**: `uid`, `hostUid`, `code`, and `createdAt` are immutable after creation; `createdAt`/`updatedAt` strictly equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated profile write**: `{ uid: "u1", displayName: "Anon", ... }` with `auth = null`.
2. **Cross-user profile read**: Authenticated as `u2`, `get /users/u1`.
3. **Shadow field injection on profile update**: Adding `{ isAdmin: true }` to `/users/u1`.
4. **Spoofed timestamp on create**: Setting `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
5. **Unbounded array DoS on unlockedThemes**: Sending 20 theme strings into `unlockedThemes`.
6. **Oversized displayName**: Sending a 500-character string to `displayName`.
7. **Invalid equippedTheme enum**: Setting `equippedTheme: "hacked-theme"`.
8. **Host hijack on room update**: Non-host attempting to change `hostUid` or `mode`.
9. **Post-terminal room mutation**: Updating `gameState` when `existing().status == 'finished'`.
10. **Outsider game move**: Authenticated user not in `playerUids` trying to update `gameState`.
11. **Private room scraping**: Running `list` on `/rooms` without `visibility == 'public' && status == 'waiting'`.
12. **ID poisoning**: Creating `/rooms/../../evil_id_1234567890` with invalid characters or length.
