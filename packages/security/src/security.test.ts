import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import {
  computeBlindIndexHmac,
  decryptAes256Gcm,
  encryptAes256Gcm,
  maskPhoneE164,
  verifyWebhookHmacSha256,
} from './crypto.js';
import { hasPermission, resolveHighestScope } from './rbac.js';

const TEST_MASTER_KEY = 'a'.repeat(64);

test('AES-256-GCM cifra y descifra correctamente', () => {
  const secret = 'betf4_live_secret_12345';
  const encrypted = encryptAes256Gcm(secret, TEST_MASTER_KEY);
  assert.notEqual(encrypted.ciphertext, secret);
  const decrypted = decryptAes256Gcm(encrypted, TEST_MASTER_KEY);
  assert.equal(decrypted, secret);
});

test('HMAC webhook verification valida firmas válidas y rechaza inválidas', () => {
  const body = JSON.stringify({ event: 'message_created', id: 10 });
  const secret = 'whsec_test_123';
  const sig = createHmac('sha256', secret).update(body).digest('hex');

  assert.equal(verifyWebhookHmacSha256(body, sig, secret), true);
  assert.equal(verifyWebhookHmacSha256(body, `sha256=${sig}`, secret), true);
  assert.equal(verifyWebhookHmacSha256(body, '00'.repeat(32), secret), false);
});

test('Enmascaramiento de teléfono y blind index', () => {
  assert.equal(maskPhoneE164('+584121234567'), '+58412****567');
  const h1 = computeBlindIndexHmac('v-12345678', 'secret');
  const h2 = computeBlindIndexHmac('V-12345678', 'secret');
  assert.equal(h1, h2);
});

test('RBAC helpers evalúan permisos y scopes', () => {
  assert.equal(hasPermission(['contacts:read', 'inbox:reply'], 'inbox:reply'), true);
  assert.equal(hasPermission(['contacts:read'], 'contacts:export_csv'), false);
  assert.equal(resolveHighestScope(['OWN', 'TEAM']), 'TEAM');
  assert.equal(resolveHighestScope(['OWN', 'ALL', 'TEAM']), 'ALL');
});
