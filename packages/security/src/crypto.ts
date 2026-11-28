import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
}

const AES_ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;

function parseMasterKey(hexKey: string): Buffer {
  const normalized = hexKey.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error('APP_ENCRYPTION_MASTER_KEY debe ser una clave hexadecimal de 64 caracteres (32 bytes)');
  }
  return Buffer.from(normalized, 'hex');
}

/**
 * Cifra secretos (API Keys Betf4, secretos MFA, cédulas sensibles) usando AES-256-GCM.
 */
export function encryptAes256Gcm(plaintext: string, masterKeyHex: string): EncryptedPayload {
  const key = parseMasterKey(masterKeyHex);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptAes256Gcm(payload: EncryptedPayload, masterKeyHex: string): string {
  const key = parseMasterKey(masterKeyHex);
  const decipher = createDecipheriv(AES_ALGORITHM, key, Buffer.from(payload.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Genera hash determinístico HMAC-SHA256 para búsquedas ciegas (ej. buscar cédula sin guardar texto plano).
 */
export function computeBlindIndexHmac(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value.trim().toUpperCase()).digest('hex');
}

/**
 * Verificación de firma HMAC-SHA256 en tiempo constante (Webhooks Chatwoot y Betf4).
 */
export function verifyWebhookHmacSha256(
  rawBody: string | Buffer,
  providedSignatureHex: string,
  webhookSecret: string,
): boolean {
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest();
  const cleanProvided = providedSignatureHex.replace(/^sha256=/i, '').trim();
  if (!/^[0-9a-fA-F]+$/.test(cleanProvided)) {
    return false;
  }
  const actual = Buffer.from(cleanProvided, 'hex');
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(expected, actual);
}

/**
 * Enmascara un teléfono E.164 (ej. +584121234567 -> +58412****567) para roles sin permiso de ver número completo.
 */
export function maskPhoneE164(phoneE164: string): string {
  if (phoneE164.length <= 7) return '***';
  const prefix = phoneE164.slice(0, 6);
  const suffix = phoneE164.slice(-3);
  return `${prefix}****${suffix}`;
}
