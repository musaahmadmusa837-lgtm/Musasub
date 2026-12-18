# Musasub Data — Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only Isolation**: Every user document, private PII profile, wallet summary, transaction record, notification, and referral record is strictly scoped under `/users/{userId}` and readable/writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or an explicitly verified Admin.
2. **PII Split Isolation**: Sensitive fields (`email`, `phone`, `pinHash`, `kycLast4`, `virtualAccountNumber`) live strictly inside `/users/{userId}/private/profile` and are never exposed to other signed-in users.
3. **Immutable Audit Trail & Terminal State Locking**: Once a transaction reaches `status: 'success'` or `status: 'failed'`, no non-admin client can modify or delete it. `uid`, `id`, `reference`, `amount`, `createdAt` remain immutable.
4. **Temporal & Schema Integrity**: Every `create` requires `createdAt == request.time && updatedAt == request.time`, exact `hasAll` + `hasOnly` field allowlisting, and strict type/size bounds on all strings and numbers.
5. **No Self-Elevated Roles**: Users cannot modify `kycTier` to bypass verification without passing the explicit KYC update action, nor can they create documents in `/admins/{adminId}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Wallet Read**: User B attempts `GET /users/userA/wallet/summary` -> `PERMISSION_DENIED`.
2. **Cross-User Transaction List**: User B attempts `LIST /users/userA/transactions` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Transaction Create**: User A creates `/users/userA/transactions/tx1` with `uid: "userB"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile**: User A creates `/users/userA/private/profile` with extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoofing**: Attacker with `email: "musaahmadmusa837@gmail.com"` and `email_verified: false` tries to read/write `/users/userA/wallet/summary` -> `PERMISSION_DENIED`.
6. **Negative Wallet Balance Attack**: User A updates `/users/userA/wallet/summary` setting `balance: -5000` -> `PERMISSION_DENIED`.
7. **Terminal Transaction Tampering**: User A updates a `'success'` transaction changing `amount` or `status` back to `'pending'` -> `PERMISSION_DENIED`.
8. **Transaction Deletion Attack**: User A attempts `DELETE /users/userA/transactions/tx1` to erase debit history -> `PERMISSION_DENIED`.
9. **Resource Poisoning (Oversized ID)**: User A attempts to create transaction with 200-character ID -> `PERMISSION_DENIED`.
10. **Client Clock Forgery**: User A creates a transaction with `createdAt` backdated to 2020 instead of `request.time` -> `PERMISSION_DENIED`.
11. **Admin Self-Escalation**: User A attempts to create `/admins/userA` -> `PERMISSION_DENIED`.
12. **Type Poisoning on Update**: User A updates `/users/userA/private/profile` with `pinSet: "yes"` (string instead of boolean) -> `PERMISSION_DENIED`.
