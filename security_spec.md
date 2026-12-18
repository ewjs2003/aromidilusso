# AROMI DI LUSSO — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Catalog Integrity**: Only verified admins (`isAdmin()`) may create, update, or delete perfume documents under `/products/{productId}`. Public visitors may only read active products (`active == true`).
2. **PII Isolation**: `/users/{userId}` contains private PII (`email`, `phone`, `shippingAddress`, `twoFactorSecretHash`). Only the owner (`request.auth.uid == userId`) or `isAdmin()` may read it. Blanket `isSignedIn()` reads are forbidden.
3. **Anti-Privilege Escalation**: Customers creating `/users/{userId}` MUST set `role == 'customer'` and `uid == request.auth.uid`. Customers may never modify `role`, `uid`, `email`, or `createdAt` on update.
4. **Order Ownership & Terminal State Locking**: Customers may create `/orders/{orderId}` ONLY for themselves (`userId == request.auth.uid`), with initial `status == 'confirmado'`, and server timestamps (`request.time`). Once an order reaches terminal state (`entregado` or `cancelado`), non-admin updates are strictly blocked. Customers may only transition `confirmado -> cancelado`. Only `isAdmin()` may advance shipment stages.
5. **Live Chat Master Gate & Atomicity**: Every message under `/chat_threads/{threadId}/messages/{messageId}` must belong to an existing parent thread verified via `existsAfter` / `get`, where `threadUserId == threadId` and only the thread owner or `isAdmin()` may read or write. Customers cannot impersonate `senderRole == 'support'`.
6. **Admin-Only Backups & Promotions**: `/backups/{backupId}` is strictly admin-only. `/promotions/{promoId}` is admin-write only and public/user read only when `active == true`.
7. **Temporal & ID Hardening**: All document IDs in single-doc operations satisfy `^[a-zA-Z0-9_\-]+$` (`<= 128` chars). Every string and list has explicit `.size()` bounds. All `createdAt` and `updatedAt` timestamps equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role (`users`)**: Customer creates `/users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Ghost / Shadow Field Injection (`users`)**: Customer updates `/users/{uid}` adding `isVerified: true` or `creditBalance: 9999`. Expected: `PERMISSION_DENIED`.
3. **Cross-User PII Read (`users`)**: Authenticated User A attempts `get` on `/users/userB`. Expected: `PERMISSION_DENIED`.
4. **Order Identity Spoofing (`orders`)**: User A creates `/orders/ord1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
5. **Order State Shortcutting (`orders`)**: Customer creates `/orders/ord2` with `status: "entregado"` or updates own order from `confirmado` to `entregado`. Expected: `PERMISSION_DENIED`.
6. **Terminal State Tampering (`orders`)**: Customer attempts to update an order whose `status == "entregado"`. Expected: `PERMISSION_DENIED`.
7. **Client Timestamp Forgery (`orders`)**: Customer creates `/orders/ord3` with client-provided backdated `createdAt`. Expected: `PERMISSION_DENIED`.
8. **Support Impersonation (`chat_threads/{id}/messages`)**: Customer posts message with `senderRole: "support"`. Expected: `PERMISSION_DENIED`.
9. **Cross-Thread Chat Eavesdropping (`chat_threads`)**: User A lists or reads User B's chat thread or messages. Expected: `PERMISSION_DENIED`.
10. **Catalog Price Tampering (`products`)**: Non-admin customer updates `pricePen` on `/products/oud-velluto` to `1`. Expected: `PERMISSION_DENIED`.
11. **Unverified Admin Email Spoof (`products`)**: Unverified token (`email_verified: false`) claiming admin email tries to create a product. Expected: `PERMISSION_DENIED`.
12. **Resource Exhaustion / ID Poisoning (`orders` / `users`)**: Payload with oversized `favorites` array (`> 50` items) or malformed document ID containing `$` / spaces or >128 chars. Expected: `PERMISSION_DENIED`.
