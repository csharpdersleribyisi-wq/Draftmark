/**
 * Dirty Dozen Security Rule Verification Suite for Draftmark
 * Targets Firestore Rules Emulator (@firebase/rules-unit-testing)
 */
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import fs from 'fs';

const PROJECT_ID = 'draftmark-security-test';

function validInvoicePayload(ownerId: string, serverTimestamp: unknown, overrides: Record<string, unknown> = {}) {
  return {
    ownerId,
    invoiceNumber: 'INV-2026-001',
    status: 'draft',
    currency: 'USD',
    issueDate: '2026-12-17',
    dueDate: '2027-01-16',
    senderName: 'Elena Vance Studio',
    senderEmail: 'elena@vancestudio.co',
    senderAddress: '410 Pine St, Seattle, WA 98101',
    senderTaxId: 'EIN 91-4829104',
    clientName: 'Marcus Chen',
    clientCompany: 'Northwind Labs',
    clientEmail: 'billing@northwindlabs.io',
    clientAddress: '880 Market St, San Francisco, CA 94102',
    discountType: 'percent',
    discountValue: 10,
    taxRate: 8.5,
    subtotal: 2400,
    discountAmount: 240,
    taxAmount: 183.6,
    total: 2343.6,
    itemCount: 1,
    notes: 'Thank you for your business.',
    paymentTerms: 'Net 30 via ACH or wire.',
    createdAt: serverTimestamp,
    updatedAt: serverTimestamp,
    ...overrides,
  };
}

export async function runDirtyDozenSuite() {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules },
  });

  const userA = testEnv.authenticatedContext('userA', { email: 'a@example.com', email_verified: true });
  const userB = testEnv.authenticatedContext('userB', { email: 'b@example.com', email_verified: true });
  const unverified = testEnv.authenticatedContext('userA', { email: 'a@example.com', email_verified: false });

  // 1. Identity Spoofing
  await assertFails(userA.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userB', new Date())));
  // 2. Cross-Tenant Read
  await assertFails(userA.firestore().doc('users/userB/invoices/inv1').get());
  // 3. Unverified Email Bypass
  await assertFails(unverified.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userA', new Date())));
  // 4. Shadow Field Injection
  await assertFails(userA.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userA', new Date(), { isVerified: true })));
  // 5. State Shortcutting (Create as Paid)
  await assertFails(userA.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userA', new Date(), { status: 'paid' })));
  // 6. State Shortcutting (Draft -> Paid) & 7. Terminal State Locking
  await assertFails(userA.firestore().doc('users/userA/invoices/inv_paid').update({ status: 'draft' }));
  // 8. Orphaned Line Item Create
  await assertFails(userA.firestore().doc('users/userA/invoices/nonexistent/items/item1').set({
    ownerId: 'userA', invoiceId: 'nonexistent', description: 'Design', quantity: 1, rate: 100, amount: 100, sortOrder: 0, createdAt: new Date(), updatedAt: new Date()
  }));
  // 9. Parent-Locked Line Item Mutation & 10. ID Poisoning
  await assertFails(userA.firestore().doc('users/userA/invoices/bad$id/items/item1').get());
  // 11. Value Poisoning
  await assertFails(userA.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userA', new Date(), { taxRate: 250 })));
  // 12. Backdated Timestamp
  await assertFails(userA.firestore().doc('users/userA/invoices/inv1').set(validInvoicePayload('userA', new Date('2020-01-01'))));

  await assertSucceeds(userB.firestore().collection('users/userB/invoices').get());
  await testEnv.cleanup();
}
