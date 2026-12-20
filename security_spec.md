# VineHub Security Specification

## 1. Data Invariants
1. A user profile at `/users/{userId}` belongs exclusively to `userId == request.auth.uid`, contains no PII (`email`, `phone`, `address`), and cannot be read or listed by other users.
2. A private saved video at `/users/{userId}/saved/{videoId}` can only be read, listed, created, or deleted by `userId == request.auth.uid`.
3. A community video at `/videos/{videoId}` is publicly readable, can only be created by a verified signed-in user with `ownerId == request.auth.uid`, `likesCount == 0`, and `createdAt == updatedAt == request.time`. Only the owner can delete it. Updates are strictly limited to atomic `likesCount` increments/decrements (+/-1) paired with a matching `/videos/{videoId}/likes/{userId}` mutation.
4. A like marker at `/videos/{videoId}/likes/{userId}` can only be created/deleted by `userId == request.auth.uid` for an existing parent video, atomically synchronized with `videos/{videoId}.likesCount`.
5. Comments under `/videos/{videoId}/comments/{commentId}` and `/catalogComments/{videoId}/comments/{commentId}` are publicly readable, can only be created by verified signed-in users with `userId == request.auth.uid` and `createdAt == request.time`, and deleted only by their author.
6. All document IDs match `^[a-zA-Z0-9_\-]+$` with length ≤ 128, and all string fields enforce explicit maximum lengths matching `firebase-blueprint.json`.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Video Create**: `{ ownerId: "victim_uid", ... }` signed in as `attacker_uid`.
2. **Shadow Field Injection**: Creating a video with extra field `{ isAdmin: true }` or `{ isVerified: true }`.
3. **Unverified Email Write**: Signed in with `email_verified: false` creating a video or comment.
4. **Cross-User Saved Queue Read**: `attacker_uid` calling `get` or `list` on `/users/victim_uid/saved`.
5. **Cross-User Profile Read**: `attacker_uid` reading `/users/victim_uid`.
6. **Direct likesCount Poisoning**: Updating `/videos/v1` with `{ likesCount: 999999 }` without a like marker.
7. **ID Poisoning**: Creating `/videos/${"a".repeat(200)}` or `/videos/bad$id!`.
8. **Comment Impersonation**: Creating a comment with `userId: "someone_else"`.
9. **Unauthorized Video Delete**: `attacker_uid` deleting a video owned by `victim_uid`.
10. **Forged Timestamp**: Creating a video with client-provided `createdAt: "2020-01-01T00:00:00Z"`.
11. **Oversized Title / Comment**: Submitting a comment with `text.length === 1000` (> 400 max).
12. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing video or user profile.
