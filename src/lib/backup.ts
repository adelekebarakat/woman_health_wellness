import * as Crypto from 'expo-crypto';
import { gcm } from '@noble/ciphers/aes';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { z } from 'zod';
import { BackupEnvelope, BackupPayload } from '@/types';

const PBKDF2_ITERATIONS = 210_000;
const MAX_KDF_ITERATIONS = 1_000_000;

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = (() => {
  const map = new Int16Array(256).fill(-1);
  for (let i = 0; i < B64_ALPHABET.length; i++) map[B64_ALPHABET.charCodeAt(i)] = i;
  return map;
})();

function bytesToB64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(triplet >>> 18) & 63];
    out += B64_ALPHABET[(triplet >>> 12) & 63];
    out += i + 1 < bytes.length ? B64_ALPHABET[(triplet >>> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64_ALPHABET[triplet & 63] : '=';
  }
  return out;
}

function b64ToBytes(value: string): Uint8Array {
  const clean = value.replace(/[\s\r\n]/g, '');
  if (clean.length % 4 !== 0) throw new BackupError('Invalid backup encoding.');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLength = (clean.length / 4) * 3 - padding;
  const out = new Uint8Array(outLength);
  let outIndex = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const c2 = clean.charCodeAt(i + 2);
    const c3 = clean.charCodeAt(i + 3);
    const v0 = B64_LOOKUP[c0];
    const v1 = B64_LOOKUP[c1];
    const v2 = c2 === 61 ? 0 : B64_LOOKUP[c2];
    const v3 = c3 === 61 ? 0 : B64_LOOKUP[c3];
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) throw new BackupError('Invalid backup encoding.');

    const triplet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIndex++] = (triplet >>> 16) & 0xff;
    if (outIndex < outLength) out[outIndex++] = (triplet >>> 8) & 0xff;
    if (outIndex < outLength) out[outIndex++] = triplet & 0xff;
  }
  return out;
}

function utf8Encode(input: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
      }
    }
    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 <= 0x7f) {
      out += String.fromCharCode(b0);
      continue;
    }
    if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      continue;
    }
    if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
      continue;
    }
    if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const codePoint = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      const adjusted = codePoint - 0x10000;
      out += String.fromCharCode(0xd800 + (adjusted >> 10), 0xdc00 + (adjusted & 0x3ff));
      continue;
    }
    throw new BackupError('Invalid backup text encoding.');
  }
  return out;
}

export class BackupError extends Error {}

export async function encryptBackup(payload: BackupPayload, password: string): Promise<BackupEnvelope> {
  if (password.length < 8) throw new BackupError('Password must be at least 8 characters.');
  const salt = Crypto.getRandomBytes(16);
  const iv = Crypto.getRandomBytes(12);
  const key = await pbkdf2Async(sha256, utf8Encode(password), salt, {
    c: PBKDF2_ITERATIONS,
    dkLen: 32,
  });

  const plaintext = utf8Encode(JSON.stringify(payload));
  const ciphertext = gcm(key, iv).encrypt(plaintext);

  return {
    app: 'menstrual-tracker',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    kdf: {
      name: 'pbkdf2-sha256',
      iterations: PBKDF2_ITERATIONS,
      saltB64: bytesToB64(salt),
    },
    cipher: {
      name: 'aes-256-gcm',
      ivB64: bytesToB64(iv),
    },
    ciphertextB64: bytesToB64(ciphertext),
  };
}

export async function decryptBackup(json: string, password: string): Promise<BackupPayload> {
  let envelope: BackupEnvelope;
  try {
    envelope = JSON.parse(json) as BackupEnvelope;
  } catch {
    throw new BackupError('This file is not a valid backup file.');
  }

  if (envelope.app !== 'menstrual-tracker' || envelope.formatVersion !== 1) {
    throw new BackupError('Unsupported backup format.');
  }
  if (envelope.kdf?.name !== 'pbkdf2-sha256' || envelope.cipher?.name !== 'aes-256-gcm') {
    throw new BackupError('Unsupported encryption settings.');
  }
  if (
    !Number.isInteger(envelope.kdf.iterations) ||
    envelope.kdf.iterations < 10_000 ||
    envelope.kdf.iterations > MAX_KDF_ITERATIONS
  ) {
    throw new BackupError('Invalid backup encryption parameters.');
  }

  try {
    const salt = b64ToBytes(envelope.kdf.saltB64);
    const iv = b64ToBytes(envelope.cipher.ivB64);
    const ciphertext = b64ToBytes(envelope.ciphertextB64);
    const key = await pbkdf2Async(sha256, utf8Encode(password), salt, {
      c: envelope.kdf.iterations,
      dkLen: 32,
    });
    const plaintext = gcm(key, iv).decrypt(ciphertext);
    const parsed = JSON.parse(utf8Decode(plaintext));
    return backupPayloadSchema.parse(parsed) as BackupPayload;
  } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError('Incorrect password or the backup file was changed.');
  }
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const flow = z.enum(['none', 'spotting', 'light', 'medium', 'heavy']);

export const backupPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  app: z.literal('menstrual-tracker'),
  settings: z
    .object({
      avgCycleLength: z.number().int().min(15).max(60),
      avgPeriodLength: z.number().int().min(1).max(14),
      remindersEnabled: z.boolean(),
      periodReminderDaysBefore: z.number().int().min(0).max(10),
      dailyLogReminderTime: z.string().nullable(),
      dailyLogReminderEnabled: z.boolean(),
      appLockEnabled: z.boolean(),
      lockOnBackground: z.boolean(),
      onboardingCompleted: z.boolean(),
      lastPeriodStart: isoDate.nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .nullable(),
  cycles: z.array(
    z.object({
      startDate: isoDate,
      endDate: isoDate.nullable(),
      notes: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
  ),
  dailyLogs: z.array(
    z.object({
      date: isoDate,
      flow,
      mood: z.string().nullable(),
      notes: z.string().nullable(),
      symptoms: z.array(z.string().min(1)),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
  ),
});
