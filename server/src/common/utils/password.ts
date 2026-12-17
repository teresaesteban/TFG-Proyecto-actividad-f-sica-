import crypto from 'node:crypto';

// Hash de contraseñas con scrypt (node:crypto, sin dependencias). Formato: scrypt$N$r$p$sal$hash (base64url).
const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 32;

export const PASSWORD_MIN_LENGTH = 8;

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(plain, salt, KEY_LEN, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64url'), hash.toString('base64url')].join('$');
}

export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  const parts = (stored ?? '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash, 'base64url');
  const given = crypto.scryptSync(plain, Buffer.from(salt, 'base64url'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return crypto.timingSafeEqual(expected, given);
}

/** Hash ficticio para gastar el mismo tiempo cuando el usuario no existe (evita enumerar correos por tiempo de respuesta). */
export const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

/** Contraseña temporal legible (sin caracteres ambiguos) para altas y restablecimientos. */
export function generatePassword(length = 12): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
}
