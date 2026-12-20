/**
 * Security Rules Verification Checklist (Dirty Dozen)
 *
 * Each case below MUST evaluate to PERMISSION_DENIED against firestore.rules:
 * 1. Cross-user GET: uid="userB" reads /users/userA/tasks/task1 -> denied by isOwner(userId)
 * 2. Cross-user LIST: uid="userB" queries /users/userA/tasks -> denied by isOwner(userId) && resource.data.ownerId == request.auth.uid
 * 3. Unverified write: uid="userA", email_verified=false creates task -> denied by isVerifiedOwner(userId)
 * 4. Spoofed ownerId: uid="userA" creates task with ownerId="userB" -> denied by isValidReminderTask
 * 5. Shadow field: uid="userA" creates task with extra key isAdmin=true -> denied by hasOnly([...])
 * 6. ID poisoning: uid="userA" creates task with id="bad id!!" -> denied by isValidId(taskId)
 * 7. Oversized title: uid="userA" creates task with title length 5000 -> denied by title.size() <= 160
 * 8. Invalid contact: uid="userA" sets recipientEmail="bad" or recipientPhone="abc" -> denied by regex guards
 * 9. Array overflow: uid="userA" sets daysOfWeek=[0,1,2,3,4,5,6,0] or ["mon"] -> denied by isValidDaysList
 * 10. Forged timestamp: uid="userA" creates/updates with client timestamp != request.time -> denied by == request.time
 * 11. Mutate done task: uid="userA" updates task where existing().status == 'done' -> denied by existing().status != 'done'
 * 12. Mutate delivery log: uid="userA" updates /users/userA/logs/log1 -> denied by allow update: if false
 */

export const DIRTY_DOZEN_PAYLOADS = [
  { id: 1, name: 'cross_user_get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'cross_user_list', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'unverified_email_write', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'spoofed_owner_id', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'shadow_field_injection', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'id_poisoning', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'oversized_title', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'invalid_contact_format', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'days_array_overflow', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'client_forged_timestamp', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'mutate_done_task', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'mutate_delivery_log', expected: 'PERMISSION_DENIED' },
] as const;
