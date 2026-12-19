# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Owner Integrity**: Every `transfer_listings`, `transfer_contacts`, `saruwa_notices`, and `support_requests` document MUST carry an immutable `ownerId` strictly equal to `request.auth.uid` on creation.
2. **PII Isolation**: Phone numbers and emails live strictly in `/transfer_contacts/{listingId}` (readable only by the owner and verified admin) and `/support_requests/{requestId}` (readable only by the owner and verified admin). `/transfer_listings` stores zero phone/email fields.
3. **Contact Exchange Privacy**: `/contact_requests/{requestId}` can only be read (`get`/`list`) by `senderId`, `recipientId`, or a verified admin. Recipient phone is only written when the recipient accepts.
4. **Verified Admin Gate**: Admin privileges require `request.auth.token.email_verified == true` and email matching `ryubaraj200@gmail.com` or an entry in `/admins/{uid}`. Clients can never write to `/admins`.
5. **Public Notice Integrity**: Notices in `/saruwa_notices` enforce `isPublic == true`, `reportCount == 0` on create, and allow non-owners only to atomically increment `reportCount` by `+1`.
6. **Strict Keys & Size Bounds**: Every write validates required/allowed keys (`hasAll`/`hasOnly`), strict types, string `.size()` limits, bounded arrays (`<= 5` desiredLocations, `<= 100` savedIds, `<= 50` checkedDocs), safe ID regex (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`== request.time`).
7. **Support Ticket State Lock**: Teachers create support requests strictly with `status == 'open'`. Only admins can resolve tickets or edit `adminNote`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on Listing Create**: `{ "ownerId": "victim-uid", ... }` by `attacker-uid`.
2. **Shadow Field Injection**: `{ ...validListing, "isAdmin": true }` (blocked by `hasOnly`).
3. **PII Injection on Public Matching Doc**: `{ ...validListing, "phone": "9841000000" }` (blocked by `hasOnly`).
4. **Unverified Admin Email Spoof**: Request with `email: "ryubaraj200@gmail.com"`, `email_verified: false` reading `/support_requests`.
5. **Blanket List of Private Contacts**: Any non-admin querying `collection('transfer_contacts')`.
6. **Cross-User Listing Update**: `attacker-uid` updating `victim-uid`'s `/transfer_listings/{id}`.
7. **Immutable Owner Swap**: Owner updating `ownerId` from `self` to `other`.
8. **Timestamp Forgery**: Create listing with client-supplied `createdAt` not equal to `request.time`.
9. **Resource Poisoning via Oversized ID**: Creating `/saruwa_notices/a*200` (fails `isValidId`).
10. **Notice Report Tampering**: Non-owner setting `reportCount: 999` or editing `title` simultaneously.
11. **Support Request Privilege Escalation**: Teacher creating a ticket with `status: "resolved"` or updating `adminNote`.
12. **Self-Assigned Admin Record**: Any signed-in user writing `/admins/{selfUid}`.
