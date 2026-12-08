# Security Specification & Threat Model — SJ Sports

## 1. Data Invariants
1. **Admin Isolation**: Only verified admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped email `sohel901190@gmail.com`) can write to `products`, `product_private`, `categories`, `banners`, `site_settings`, `coupons`, `inventory_logs`, or read `newsletter` and `product_private`.
2. **PII Isolation**: Customer PII (`phone`, `address`, `email` in `orders` and `users/{uid}/private/{docId}`) is readable only by the owning user (`request.auth.uid`) or an admin. Public order tracking (`order_tracking/{orderId}`) exposes strictly non-PII status and courier tracking fields via single-document `get` only (no `list`).
3. **Cost Price Isolation**: Wholesale/unit `costPrice` is stored exclusively in `product_private/{productId}` and blocked from public reads.
4. **Order Integrity**: Authenticated customers may only create orders with `userId == request.auth.uid`, `status == 'pending'`, `paymentVerified == false`, and `createdAt == request.time`. Customers may only update their own order to `status == 'cancelled'` while `existing().status == 'pending'`.
5. **Review Moderation**: Customers can only create reviews with `approved == false` and `userId == request.auth.uid`. Public `list` on `reviews` strictly enforces `resource.data.approved == true`.
6. **Temporal & ID Hardening**: All document IDs match `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars) and all timestamps match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: Request with `email == 'sohel901190@gmail.com'` and `email_verified == false` attempting to write `/products/p1` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Order**: Authenticated user creating `/orders/ord_1` with extra `isAdmin: true` or `paymentVerified: true` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Order**: Authenticated user `uid_A` creating `/orders/ord_2` with `userId: 'uid_B'` -> `PERMISSION_DENIED`.
4. **Customer Self-Approving Review**: Authenticated user creating `/reviews/rev_1` with `approved: true` -> `PERMISSION_DENIED`.
5. **Unapproved Review Scraping**: Unauthenticated user running `list` on `/reviews` without `approved == true` filter -> `PERMISSION_DENIED`.
6. **Public Cost Price Read**: Non-admin user reading `/product_private/p1` -> `PERMISSION_DENIED`.
7. **Cross-Customer PII Read**: Authenticated user `uid_A` reading `/orders/ord_belonging_to_B` or `/users/uid_B/private/info` -> `PERMISSION_DENIED`.
8. **Order Status Escalation**: Customer updating `/orders/ord_A` to `status: 'delivered'` or modifying `total: 1` -> `PERMISSION_DENIED`.
9. **Terminal State Violation**: Customer attempting to cancel an already `'shipped'` or `'delivered'` order -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Creating `/products/` with ID > 128 chars or containing invalid symbols (`../bad`) -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating `/orders/ord_3` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
12. **Newsletter Enumeration**: Non-admin user attempting `list` or `get` on `/newsletter` -> `PERMISSION_DENIED`.
