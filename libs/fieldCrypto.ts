/**
 * Field-level encryption for secrets persisted in PostgreSQL columns.
 *
 * AES-256-GCM using INTEGRATION_ENCRYPTION_KEY (64 hex chars = 256-bit key).
 * Stored format: `enc:v1:<ivHex>:<authTagHex>:<cipherHex>` — rows without the
 * prefix are treated as legacy plaintext and returned as-is on read, so this
 * can be adopted without a data migration.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { logger } from './logger';

const PREFIX = 'enc:v1:';
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;

let warnedMissingKey = false;

function getKey(): Buffer | null {
  const key = process.env.INTEGRATION_ENCRYPTION_KEY;
  if (!key) return null;
  const buf = Buffer.from(key, 'hex');
  if (buf.length !== KEY_LENGTH) {
    throw new Error('INTEGRATION_ENCRYPTION_KEY must be 64 hex characters (256-bit)');
  }
  return buf;
}

function isEncryptedField(value: string): boolean {
  return value.startsWith(PREFIX);
}

/**
 * Encrypt a secret field for storage. In production, a missing
 * INTEGRATION_ENCRYPTION_KEY throws (secrets must never be stored in
 * plaintext). In development/test it falls back to plaintext so local setups
 * without the key keep working.
 */
export function encryptField(plaintext: string | undefined | null): string {
  if (!plaintext) return '';
  const key = getKey();
  if (!key) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('INTEGRATION_ENCRYPTION_KEY is required to store SSO secrets');
    }
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      logger.warn('INTEGRATION_ENCRYPTION_KEY not set — storing SSO secrets in plaintext (non-production only)');
    }
    return plaintext;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return `${PREFIX}${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt a stored field. Values without the `enc:v1:` prefix are legacy
 * plaintext and returned unchanged.
 */
export function decryptField(stored: string | undefined | null): string | undefined {
  if (!stored) return undefined;
  if (!isEncryptedField(stored)) return stored;
  const key = getKey();
  if (!key) {
    throw new Error('INTEGRATION_ENCRYPTION_KEY is required to read encrypted SSO secrets');
  }
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 3) throw new Error('Corrupted encrypted field');
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
}
