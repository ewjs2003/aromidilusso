import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

describe('AROMI DI LUSSO — Firestore Security Rules Audit (Dirty Dozen)', () => {
  it('enforces rules_version 2 and global default-deny safety net', () => {
    expect(rulesContent).toContain("rules_version = '2';");
    expect(rulesContent).toContain('match /{document=**} {\n      allow read, write: if false;');
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    const collections = ['products', 'settings', 'users', 'admins', 'orders', 'chat_threads', 'messages', 'promotions', 'backups', 'counters', 'complaints'];
    for (const col of collections) {
      expect(rulesContent).toContain(`match /${col}/`);
    }
    expect(Object.keys(blueprint.firestore).length).toBe(11);
  });

  it('blocks self-assigned admin roles on user profile creation (#1)', () => {
    expect(rulesContent).toContain("incoming().role == 'customer'");
    expect(rulesContent).toContain('incoming().role == existing().role');
  });

  it('blocks ghost/shadow fields via strict hasAll and hasOnly checks (#2)', () => {
    expect(rulesContent).toContain('data.keys().hasAll(');
    expect(rulesContent).toContain('data.keys().hasOnly(');
    expect(rulesContent).toContain('affectedKeys().hasOnly(');
  });

  it('isolates PII on users, orders, and complaints without blanket isSignedIn reads (#3, #9)', () => {
    expect(rulesContent).not.toMatch(/allow\s+(read|get|list):\s*if\s*isSignedIn\(\)\s*;/);
    expect(rulesContent).toContain('allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());');
    expect(rulesContent).toContain('allow list: if isSignedIn() && (existing().userId == request.auth.uid || isAdmin());');
    expect(rulesContent).toContain('allow get: if isValidId(complaintId) && isAdmin();');
    expect(rulesContent).toContain('incoming().status == \'PENDIENTE\'');
    expect(rulesContent).toContain('incoming().lastNumber == existing().lastNumber + 1');
  });

  it('prevents order identity spoofing, state shortcutting, and terminal state tampering (#4, #5, #6)', () => {
    expect(rulesContent).toContain('incoming().userId == request.auth.uid');
    expect(rulesContent).toContain("incoming().status == 'confirmado'");
    expect(rulesContent).toContain("existing().status == 'confirmado'");
    expect(rulesContent).toContain("incoming().status == 'cancelado'");
  });

  it('enforces temporal integrity with request.time (#7)', () => {
    expect(rulesContent).toContain('incoming().createdAt == request.time');
    expect(rulesContent).toContain('incoming().updatedAt == request.time');
    expect(rulesContent).toContain('incoming().createdAt == existing().createdAt');
  });

  it('prevents support role impersonation and enforces Master Gate atomicity on chat messages (#8)', () => {
    expect(rulesContent).toContain("(isOwner(threadId) && incoming().senderRole == 'customer')");
    expect(rulesContent).toContain("(isAdmin() && incoming().senderRole == 'support')");
    expect(rulesContent).toContain('existsAfter(/databases/$(database)/documents/chat_threads/$(threadId))');
  });

  it('protects catalog prices, shipping zones, and enforces email_verified against admin spoofing (#10, #11)', () => {
    expect(rulesContent).toContain('request.auth.token.email_verified == true');
    expect(rulesContent).toContain("incoming().diff(existing()).affectedKeys().hasOnly(['stock', 'variants', 'updatedAt'])");
    expect(rulesContent).toContain('data.images.size() <= 3');
    expect(rulesContent).toContain('data.variants.size() <= 20');
    expect(rulesContent).toContain('data.shippingZones.size() <= 40');
  });

  it('enforces ID regex hardening and array size limits against resource exhaustion (#12)', () => {
    expect(rulesContent).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rulesContent).toContain('data.favorites.size() <= 50');
    expect(rulesContent).toContain('data.items.size() <= 25');
  });

  it('strictly validates optional Yape / Plin operation number (<= 8 digits) and security code (<= 4 digits) on orders', () => {
    expect(rulesContent).toContain("'yapeOperationNumber', 'paymentSecurityCode'");
    expect(rulesContent).toContain("data.yapeOperationNumber.matches('^[0-9]{1,8}$')");
    expect(rulesContent).toContain("data.paymentSecurityCode.matches('^[0-9]{1,4}$')");
  });

  it('strictly validates correlative electronic invoiceNumber and authenticated invoice counters', () => {
    expect(rulesContent).toContain("'invoiceNumber'");
    expect(rulesContent).toContain("data.invoiceNumber.matches('^[BF]001-[0-9]{6}$')");
    expect(rulesContent).toContain("isAuthenticatedAccount() && counterId.matches('^invoices_[BF]001$')");
  });

  it('bounds administrable olfactiveFamilies list size and olfactiveFamily string length', () => {
    expect(rulesContent).toContain('data.olfactiveFamilies.size() <= 30');
    expect(rulesContent).toContain('data.olfactiveFamily is string && data.olfactiveFamily.size() >= 2 && data.olfactiveFamily.size() <= 60');
  });

  it('bounds administrable categories list size and category string length', () => {
    expect(rulesContent).toContain('data.categories.size() <= 30');
    expect(rulesContent).toContain('data.category is string && data.category.size() >= 2 && data.category.size() <= 60');
  });

  it('strictly validates optional payment transfer receipt image (data:image/ <= 180000) and filename on orders', () => {
    expect(rulesContent).toContain("'paymentReceiptImage', 'paymentReceiptName'");
    expect(rulesContent).toContain("data.paymentReceiptImage.size() <= 180000 && data.paymentReceiptImage[0:11] == 'data:image/'");
    expect(rulesContent).toContain('data.paymentReceiptName.size() <= 120');
  });
});
