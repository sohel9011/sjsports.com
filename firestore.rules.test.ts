/**
 * Security Rules Adversarial Verification Suite (Dirty Dozen)
 * Validates schema boundaries, identity checks, PII isolation, and rule invariants
 * matching security_spec.md and firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  expectedResult: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    collection: 'products',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authEmail: 'sohel901190@gmail.com', emailVerified: false, id: 'p1' },
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Order',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { orderId: 'ord_1', isAdmin: true, paymentVerified: true },
  },
  {
    id: 3,
    name: 'Identity Spoofing on Order',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authUid: 'uid_A', userId: 'uid_B', orderId: 'ord_2' },
  },
  {
    id: 4,
    name: 'Customer Self-Approving Review',
    collection: 'reviews',
    expectedResult: 'PERMISSION_DENIED',
    payload: { id: 'rev_1', productId: 'p1', userId: 'uid_A', approved: true },
  },
  {
    id: 5,
    name: 'Unapproved Review Scraping',
    collection: 'reviews',
    expectedResult: 'PERMISSION_DENIED',
    payload: { query: 'list reviews without approved == true filter' },
  },
  {
    id: 6,
    name: 'Public Cost Price Read',
    collection: 'product_private',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authUid: 'customer_1', doc: 'product_private/p1' },
  },
  {
    id: 7,
    name: 'Cross-Customer PII Read',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authUid: 'uid_A', targetOwner: 'uid_B' },
  },
  {
    id: 8,
    name: 'Order Status Escalation',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authUid: 'uid_A', status: 'delivered', total: 1 },
  },
  {
    id: 9,
    name: 'Terminal State Violation',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { existingStatus: 'shipped', nextStatus: 'cancelled' },
  },
  {
    id: 10,
    name: 'ID Poisoning',
    collection: 'products',
    expectedResult: 'PERMISSION_DENIED',
    payload: { id: '../invalid_id_' + 'x'.repeat(130) },
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    collection: 'orders',
    expectedResult: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Newsletter Enumeration',
    collection: 'newsletter',
    expectedResult: 'PERMISSION_DENIED',
    payload: { authUid: 'customer_1', operation: 'list' },
  },
];
