# Security Specification — Draftmark Invoice Generator & Tracker

## 1. Data Invariants
1. **Owner Isolation**: All business profiles, invoices, and line items live under `/users/{userId}/...` and are readable/writable only when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Identity Integrity**: Every document (`BusinessProfile`, `Invoice`, `LineItem`) must carry `ownerId == request.auth.uid` on creation, and `ownerId` is immutable after creation.
3. **Line Item Relational Integrity**: A `LineItem` at `/users/{userId}/invoices/{invoiceId}/items/{itemId}` cannot exist without a valid parent `Invoice` owned by `request.auth.uid` (verified via `get()` or `getAfter()` for atomic batches), and `LineItem.invoiceId` must match `{invoiceId}` and remain immutable.
4. **State Transition & Terminal Locking**: New invoices must start in `draft` status. Valid transitions are `draft -> sent`, `sent -> draft`, and `sent -> paid`. Once an invoice reaches `paid`, it is locked from further mutations (`existing().status != 'paid'`), and its child line items cannot be added or modified.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, `createdAt` is immutable on update, and `updatedAt` must equal `request.time` on every update.
6. **Strict Schema & Bounds**: Unknown/ghost fields are rejected via `hasAll()` + `hasOnly()` on create and `affectedKeys().hasOnly()` on update. All strings have explicit `.size()` caps, IDs match `^[a-zA-Z0-9_\-]+$`, and numeric quantities/rates/taxes are bounded.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Invoice Create**: Authenticated user A creates an invoice under `/users/userA/invoices/inv1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant Read/List**: Authenticated user A queries or reads `/users/userB/invoices/inv1`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempts to create an invoice. Expected: `PERMISSION_DENIED`.
4. **Shadow/Ghost Field Injection**: User creates an invoice with an extra undocumented field `isVerified: true` or `adminOverride: true`. Expected: `PERMISSION_DENIED`.
5. **State Shortcutting (Create as Paid)**: User creates a new invoice directly with `status: "paid"`. Expected: `PERMISSION_DENIED`.
6. **State Shortcutting (Draft to Paid)**: User updates a `draft` invoice directly to `status: "paid"`, skipping `sent`. Expected: `PERMISSION_DENIED`.
7. **Terminal State Tampering**: User attempts to modify `total`, `clientName`, or `status` on an invoice whose existing status is `paid`. Expected: `PERMISSION_DENIED`.
8. **Orphaned Line Item Create**: User attempts to create a line item under `/users/userA/invoices/nonexistent_inv/items/item1`. Expected: `PERMISSION_DENIED`.
9. **Parent-Locked Line Item Mutation**: User attempts to add or edit a line item under an invoice whose status is `paid`. Expected: `PERMISSION_DENIED`.
10. **ID Poisoning**: User attempts to write to `/users/userA/invoices/bad$id!with*invalid^chars` or an ID exceeding 128 characters. Expected: `PERMISSION_DENIED`.
11. **Value Poisoning / Resource Exhaustion**: User sends a 2,000-character `description` in a line item or `taxRate: 250` or negative `rate: -50`. Expected: `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Immutable Field Tampering**: User sends a backdated `createdAt` or mutates `createdAt` / `ownerId` during an update. Expected: `PERMISSION_DENIED`.
