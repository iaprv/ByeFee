# ByeFee Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` is strictly isolated to the authenticated, email-verified user whose `request.auth.uid == userId` (deletes and owner reads allow signed-in owner so unverified users can inspect status or delete their account).
2. Every `Subscription` must have `ownerId == request.auth.uid`, positive bounded `amount`, valid `billingCycle` (`weekly|monthly|quarterly|half_yearly|yearly`), optional bounded `billingIntervalMonths` (1–12), valid `payVia`, optional valid `paymentRail` (`UPI AutoPay|Card e-mandate|Google Play|Apple Subscriptions|Netbanking SI|Direct Billing`), optional UPI metadata (`upiApp`, `mandateRef` <= 80 chars, `upiCapType`, `mandateValidUntil` ISO date), valid `plan` (`keep|cancel`), boolean `trial`, valid ISO date `nextRenewalDate`, and bounded string fields.
3. No raw base64 file uploads or image blobs are stored in Firestore; only lightweight proof metadata (`proofRef`, `proofDate`, `proofNote`) is synced to Firestore, while optional uploaded proof files (< 5 MB) stay strictly on the user's device in IndexedDB/localStorage.
4. `ReminderSettings.leadDays` is bounded to at most 4 numeric items (`[7, 3, 1]` etc.); `lastCheckup` is empty or `YYYY-MM-DD`.
5. Every `SubscriptionEvent` (price memory / activity log) must belong to an existing parent `Subscription` owned by `request.auth.uid`, and `subId` must match the path parameter.
6. `createdAt`, `uid`, `ownerId`, and `subId` are immutable after creation; timestamps must equal `request.time`.
7. `SupportTicket` submissions are strictly owner-scoped (`ownerId == request.auth.uid`), must start with `status == 'open'`, and cannot be modified by clients to spoof resolution status.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read of `/users/{uid}/subscriptions/{subId}` -> `PERMISSION_DENIED`
2. Cross-user read of another user's profile `/users/{otherUid}` -> `PERMISSION_DENIED`
3. Unverified email user creating a subscription -> `PERMISSION_DENIED`
4. Spoofed `ownerId` inside a new subscription payload -> `PERMISSION_DENIED`
5. Shadow/ghost field `isAdmin: true` injected on profile create -> `PERMISSION_DENIED`
6. Oversized `name` (500 chars), `mandateRef` (200 chars), or `cancelSteps` (5000 chars) -> `PERMISSION_DENIED`
7. Negative or zero `amount` (`-10`) or out-of-range `billingIntervalMonths` (`24`) on subscription -> `PERMISSION_DENIED`
8. Invalid `payVia`, `paymentRail`, `upiApp`, `upiCapType`, or `billingCycle` enum value -> `PERMISSION_DENIED`
9. Oversized `leadDays` array (e.g. 20 elements) or non-numeric element -> `PERMISSION_DENIED`
10. Client forging `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`
11. Modifying immutable `ownerId` during subscription update -> `PERMISSION_DENIED`
12. Blanket list query on `/supportTickets` without `ownerId == request.auth.uid` -> `PERMISSION_DENIED`
