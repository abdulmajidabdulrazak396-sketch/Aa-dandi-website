# Security Specification: A.A Dandi Nigerian Limited Sole Super Admin RBAC

## 1. Data Invariants
1. **Default Deny**: No collection or document in Firestore is publicly readable or writable. Every operation requires a verified Firebase Auth session (`request.auth != null && request.auth.token.email_verified == true`).
2. **Sole Primary Super Admin**: Only `kamalyawale44@gmail.com` (`email_verified == true`) can hold `role == 'Admin'`. No other email can ever be created, invited, or promoted to `Admin`.
3. **No Self-Registration / Role Elevation**: An authenticated user cannot create their own `/admin_users/{uid}` document unless:
   - They are the verified Primary Super Admin (`kamalyawale44@gmail.com` with `email_verified == true`), creating their own `/admin_users/{uid}` with `role == 'Admin'` and `status == 'Active'` while `/admin_config/bootstrap` does not yet exist, OR
   - They are a verified employee (`email != 'kamalyawale44@gmail.com'`) holding a matching `Pending` invitation at `/admin_invites/{inviteId}` whose role is strictly `Staff` or `Manager`, whose `permissions` match the invite, and whose batch atomically marks `/admin_invites/{inviteId}` as `Accepted`.
4. **Immutable Super Admin Protection**: Nobody can update, demote, disable, or delete the Primary Super Admin (`kamalyawale44@gmail.com`) document in `/admin_users`.
5. **Immutable Audit & Identity Fields**: `uid`, `email`, `invitedByUid`, and `createdAt` cannot be altered after creation. Timestamps (`createdAt`, `updatedAt`, `lastLoginAt`) must match `request.time`.
6. **PII Isolation**: User directories (`/admin_users` and `/admin_invites`) can only be listed by the Primary Super Admin (`kamalyawale44@gmail.com`). Employees can only read their own `/admin_users/{uid}` document.

## 2. Adversarial Payloads Blocked
1. **Unauthenticated Read**: `getDoc('/admin_users/any-uid')` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Create `/admin_users/{uid}` with `email: 'kamalyawale44@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin**: Random user (`attacker@example.com`, verified) creating `/admin_users/{uid}` with `role: 'Admin'` -> `PERMISSION_DENIED`.
4. **Admin Invite Creation**: Any attempt to create `/admin_invites/{inviteId}` with `role: 'Admin'` -> `PERMISSION_DENIED`.
5. **Employee Promotion to Admin**: Updating `/admin_users/{staffUid}` to set `role: 'Admin'` -> `PERMISSION_DENIED`.
6. **Primary Super Admin Tampering**: Updating or deleting `/admin_users/{superAdminUid}` (`email == 'kamalyawale44@gmail.com'`) -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Creating `/admin_users/{uid}` with extra field `isSuperAdmin: true` -> `PERMISSION_DENIED`.
8. **Permission Escalation via Invite Claim**: Staff user claiming `/admin_invites/{inviteId}` while injecting unauthorized `permissions` or `role: 'Admin'` -> `PERMISSION_DENIED`.
9. **Blanket User List Scraping**: Staff or Manager user listing `/admin_users` or `/admin_invites` -> `PERMISSION_DENIED`.
10. **Staff Self-Promotion Update**: Active `Staff` updating own `/admin_users/{uid}` `role` or `permissions` -> `PERMISSION_DENIED`.
11. **Second Bootstrap Attempt**: Creating `/admin_config/bootstrap` after it already exists -> `PERMISSION_DENIED`.
12. **Revoked Invite Claim**: User claiming an `/admin_invites/{inviteId}` whose status is `'Revoked'` -> `PERMISSION_DENIED`.
