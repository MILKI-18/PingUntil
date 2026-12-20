# Security Specification — PingUntil

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document under `/users/{userId}` (profile, settings, tasks, logs) must belong solely to `request.auth.uid == userId` with `ownerId == request.auth.uid`.
2. **PII Isolation**: Email addresses and WhatsApp phone numbers are never stored on `/users/{userId}`; they live solely in the owner-only `/users/{userId}/settings/{settingId}` and `/users/{userId}/tasks/{taskId}` subcollections.
3. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Terminal Done State**: Once a `ReminderTask` reaches `status == 'done'`, no further updates are allowed (only deletion or duplicating into a new active task).
6. **Append-Only Delivery Logs**: `DeliveryLog` records cannot be updated after creation.
7. **Server-Only Secrets**: Email (Resend/SMTP) and WhatsApp (Meta Cloud API/Twilio) credentials exist solely in server `process.env` and are never exposed to the client or persisted in Firestore.
8. **Authenticated Dispatch Route**: `POST /api/reminders/send` verifies a valid Firebase ID token (`Authorization: Bearer <token>`) before attempting outbound delivery.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get /users/userA/tasks/task1`.
2. **Cross-user list**: User B attempts `list /users/userA/tasks` without matching `ownerId`.
3. **Unverified email write**: User A with `email_verified: false` attempts `create /users/userA/tasks/task1`.
4. **Spoofed ownerId**: User A creates a task with `ownerId: "userB"`.
5. **Shadow field injection**: User A creates a task with an unexpected field `"isAdmin": true`.
6. **ID poisoning**: User A creates a task with ID `"bad/id$with spaces"` or length > 128 chars.
7. **Oversized string DoW**: User A sets `title` to a 5,000-character string.
8. **Invalid phone/email format**: User A sets `recipientEmail: "not-an-email"` or `recipientPhone: "abc123"`.
9. **Array overflow**: User A sets `daysOfWeek: [0, 1, 2, 3, 4, 5, 6, 7]` (8 items > max 7) or `[ "mon" ]`.
10. **Client-forged timestamp**: User A sets `createdAt` or `updatedAt` to a past timestamp instead of `request.time`.
11. **Mutating a done task**: User A attempts to update `nextReminderAtMs` or reopen a task whose `status == 'done'`.
12. **Tampering with delivery logs**: User A attempts `update /users/userA/logs/log1` to change `deliveryStatus` to `'sent'`.
