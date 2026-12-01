# Security Specification — Float Radio Track Likes & Analytics

## 1. Data Invariants
1. **Identity Integrity (`TrackLike`)**: A `trackLikes/{likeId}` document can only be created or deleted by a verified signed-in user (`request.auth.uid`), and `likeId` must equal `${request.auth.uid}_${trackKey}`.
2. **No Updates to Individual Likes**: Individual like events (`trackLikes/{likeId}`) are immutable (create/delete only).
3. **Owner-Scoped Reads on User Likes**: Both `get` and `list` on `trackLikes` strictly require `resource.data.userId == request.auth.uid`.
4. **Atomic Aggregate Consistency (`tracks/{trackKey}`)**: Creating a `trackLikes/{likeId}` must atomically create or increment `tracks/{trackKey}` (`likesCount == 1` on create, `likesCount == existing().likesCount + 1` on increment), and deleting a `trackLikes/{likeId}` must atomically decrement `tracks/{trackKey}` (`likesCount == existing().likesCount - 1`, never negative).
5. **Temporal Integrity & Size Bounds**: Every string field has strict `.size()` bounds; `likedAt`, `createdAt`, `lastLikedAt` must equal `request.time`.
6. **Zero PII in `tracks`**: Publicly readable `tracks/{trackKey}` aggregates contain only song/station metadata and integer `likesCount`, never UIDs or emails.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating `trackLikes/uid1_trk1` with `request.auth == null`.
2. **Unverified Email**: Creating `trackLikes/uid1_trk1` with `email_verified == false`.
3. **Identity Spoofing**: User `uidA` tries creating `trackLikes/uidB_trk1` with `userId: "uidB"`.
4. **Mismatched Document ID**: User `uidA` tries creating `trackLikes/arbitrary_id` with `userId: "uidA"`.
5. **Shadow Field Injection**: Creating `trackLikes/uidA_trk1` with extra field `isAdmin: true` or `weight: 999`.
6. **Standalone Like Without Atomic Track Update**: Creating `trackLikes/uidA_trk1` without updating `tracks/trk1` in the same batch (`existsAfter` fails).
7. **Arbitrary Likes Count Inflation**: Creating `tracks/trk1` with `likesCount: 5000` instead of `1`.
8. **Fake Increment Without User Like**: Incrementing `tracks/trk1` `likesCount` by `+1` without creating `trackLikes/${uid}_trk1` in the same batch.
9. **Double-Like Inflation**: User who already has `trackLikes/uidA_trk1` attempts to increment `tracks/trk1` again.
10. **Client Timestamp Forgery**: Creating `trackLikes/uidA_trk1` with `likedAt` set to a past/future client timestamp instead of `request.time`.
11. **Oversized String / DoW Poisoning**: Sending a 50KB string in `artist`, `title`, or `likeId`.
12. **Cross-User Like Enumeration (`list`)**: User `uidA` runs `getDocs(collection(db, 'trackLikes'))` without filtering `where('userId', '==', 'uidA')`.
