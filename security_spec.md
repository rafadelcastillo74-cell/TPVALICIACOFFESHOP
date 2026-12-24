# Security Specification — Alicia Coffeeshop TPV

## 1. Data Invariants
- All reads and writes require a verified Firebase Auth user (`request.auth != null && request.auth.token.email_verified == true`).
- Only the venue owner (`rafa.delcastillo74@gmail.com` with `email_verified == true`), listed `/admins/{uid}`, or explicitly authorized emails in `/authorizedEmails/{email}` can access operational collections (`staffPublic`, `categories`, `products`, `tables`, `orders`, `orders/{id}/items`, `tickets`, `config/*`).
- Operator passcodes (`passcode`) live strictly in `/staff/{staffId}`, isolated from `/staffPublic/{staffId}` and accessible only to `isAdmin()`.
- Waiters/authorized terminals can create/update orders, order items, tickets, increment `config/counters`, and update live table state (`status`, `currentOrderId`, `currentTotal`, `currentItemCount`, `currentGuests`, `waiterName`, `openedAt`, `updatedAt`), but cannot delete menu products, alter floorplan coordinates, alter printer settings, or read `/staff`.
- Every document ID uses strict regex validation (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
- Every string and list enforces `.size()` limits and strict key allowlists (`hasAll` + `hasOnly` on `create`, `affectedKeys().hasOnly()` on `update`).
- Server timestamps (`request.time`) are enforced on `createdAt` / `updatedAt`.
- Terminal state locking protects `paid` / `cancelled` orders and `refunded` tickets from non-admin mutation.

## 2. The Dirty Dozen Payloads (Blocked by Rules)
1. Unauthenticated read on `/products` -> DENIED
2. Unverified email claiming owner email (`email_verified: false`) -> DENIED
3. Non-admin reading `/staff/{id}` (password leak attempt) -> DENIED
4. Non-admin creating/editing `/products` or `/categories` -> DENIED
5. Shadow field injection (`isAdmin: true` or `extra: 1`) on `orders` create -> DENIED
6. Oversized ID (`"a".repeat(200)`) on `/tables/{id}` -> DENIED
7. Negative price (`price: -5`) on `/products` -> DENIED
8. Waiter mutating table layout coordinates (`x`, `y`, `width`) -> DENIED
9. Updating a `paid` order as non-admin -> DENIED
10. Invalid timestamp (client-forged `createdAt`) -> DENIED
11. Unbounded list (`variants.size() > 10` or `elements.size() > 40`) -> DENIED
12. Deleting a closed ticket as non-admin -> DENIED
