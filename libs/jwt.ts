/**
 * JWT Seam — the only file allowed to import `jsonwebtoken`.
 *
 * All token signing/verifying/decoding goes through these helpers so a
 * future swap to `jose` (WebCrypto, EdDSA, native JWKS) is a 1-file change.
 * The exported `JwtPayload` type is the project-wide token claims contract.
 */

import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { KeyObject } from 'crypto';

export type { JwtPayload } from 'jsonwebtoken';

/** Secret or public/private key material accepted by sign/verify. */
export type JwtSecret = string | Buffer | KeyObject;

export interface JwtSignOptions {
  /** Human-readable duration ('7d', '24h') or seconds — normalized inside the seam. */
  expiresIn?: string | number;
  algorithm?: string;
  issuer?: string;
  audience?: string | string[];
  subject?: string;
  keyid?: string;
  notBefore?: number;
  jwtid?: string;
}

export interface JwtVerifyOptions {
  algorithms?: string[];
  issuer?: string;
  audience?: string | string[];
  clockTolerance?: number;
  ignoreExpiration?: boolean;
  ignoreNotBefore?: boolean;
}

export function signToken(
  payload: JwtPayload | Record<string, unknown> | string | Buffer,
  secret: JwtSecret,
  options: JwtSignOptions = {},
): string {
  return jwt.sign(payload as JwtPayload, secret as jwt.Secret, options as jwt.SignOptions);
}

export function verifyToken<T = JwtPayload>(token: string, secret: JwtSecret, options: JwtVerifyOptions = {}): T {
  return jwt.verify(token, secret as jwt.Secret, options as jwt.VerifyOptions) as T;
}

export function decodeToken<T = JwtPayload>(token: string, options?: { complete?: boolean }): T | null {
  return jwt.decode(token, options) as T | null;
}

/** kid/alg header fields without verifying — used for JWKS key selection. */
export function decodeTokenHeader(token: string): { kid?: string; alg?: string } | null {
  const decoded = jwt.decode(token, { complete: true });
  return decoded && typeof decoded === 'object' ? (decoded.header as { kid?: string; alg?: string }) : null;
}
