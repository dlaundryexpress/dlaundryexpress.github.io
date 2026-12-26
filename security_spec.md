# Security Specification — D Laundry Express LMIS

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined collection or document path is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Email Verification Mandate**: All authenticated staff reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero Client-Side Role Self-Assignment**: Non-admin users cannot create or modify `/staff/{uid}` or set `role: 'admin'` in `/accessRequests/{uid}` to gain privileges. Only `isAdmin()` (bootstrapped admin `asylumrozs@gmail.com` or an existing active `admin` in `/staff/{uid}`) can manage `/staff/{uid}`.
4. **Sequential Laundry State Machine**: Workers (`isWorker()`) can ONLY advance `/orders/{orderId}` and `/publicTracking/{trackingToken}` one step forward along the exact sequence:
   `received` -> `washing` -> `drying` -> `ironing` -> `ready` -> `completed`.
5. **Terminal State Locking**: Once `status == 'completed'`, workers cannot modify the order. Only `isAdmin()` may perform corrective updates.
6. **PII Isolation**: Customer personal data (`customerName`, `customerPhone`, `address`, `notes`) lives strictly inside `/customers/{customerId}` (Admin-only) and `/orders/{orderId}` (Staff-only). `/publicTracking/{trackingToken}` holds zero PII, denies `list` queries (`allow list: if false;`), and allows direct `get` only by exact unguessable `trackingToken`. `/publicFeed/{orderId}` exposes only non-sensitive incoming/outgoing order summaries (`orderNumber`, `serviceName`, `weightKg`, `status`, `estimatedCompletion`, `createdAt`, `updatedAt`) with zero customer PII, zero `trackingToken`, and zero financial amounts.
7. **Temporal Integrity & Immortal Fields**: `createdAt`, `createdBy`, `id`, `orderNumber`, and `trackingToken` are immutable after creation. All `createdAt` / `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Order Create**: Payload adds `isAdminOverride: true` to `/orders/{orderId}`. Blocked by `data.keys().hasOnly([...])`.
2. **Privilege Escalation via Access Request**: Signed-in non-admin creates `/staff/{uid}` with `role: 'admin'`. Blocked by `allow create: if isAdmin()`.
3. **Worker State Shortcutting**: Worker sends `status: 'completed'` while existing order is `'received'`. Blocked by `isValidNextStatus(existing().status, incoming().status)`.
4. **Worker Financial Tampering**: Worker updates `paidAmount` or `totalPrice` during status transition. Blocked by `affectedKeys().hasOnly(['status', 'statusHistory', 'updatedAt', 'lastWorkerId', 'lastWorkerName'])`.
5. **Terminal State Mutation by Worker**: Worker attempts to update an order already at `status: 'completed'`. Blocked by `existing().status != 'completed'`.
6. **Public Tracking Enumeration (`list` scraping)**: Unauthenticated user queries `collection(db, 'publicTracking')`. Blocked by `allow list: if false;`.
7. **Unverified Email Spoofing**: Token with `email: 'asylumrozs@gmail.com'` and `email_verified: false`. Blocked by `request.auth.token.email_verified == true`.
8. **ID Poisoning / Oversized Document ID**: Request to `/orders/<2KB-junk-string>`. Blocked by `isValidId(orderId)` (`size() <= 128` & regex).
9. **Client Timestamp Forgery**: Creating `/orders/{orderId}` with `createdAt` backdated by 30 days. Blocked by `incoming().createdAt == request.time`.
10. **Negative Price / Overpayment Corruption**: Creating order with `totalPrice: -5000` or `remainingBalance: -1000`. Blocked by `isValidOrder()` numeric invariants.
11. **Customer PII Leak to Unauthenticated / Non-Staff**: Unauthenticated `get` or `list` on `/customers/{customerId}` or `/orders/{orderId}`, or injecting PII fields into `/publicFeed/{orderId}`. Blocked by `isAdmin()` / `isStaff()` and strict `hasOnly(...)` schema validation on `/publicFeed/{orderId}`.
12. **Array Exhaustion Attack**: Order payload with 100 items or 50 history entries. Blocked by `items.size() <= 30` and `statusHistory.size() <= 15`.

## 3. Red Team Audit Checklist
- Every `allow update` begins with `isValid[Entity](incoming())`.
- Every `string` check enforces `.size()` upper bound.
- Every document ID path variable validates `isValidId(...)` on `get`, `create`, `update`, `delete` (never on `list`).
- No blanket `allow read: if isSignedIn();` rules exist.
