import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { hashSecretToken, mintSecretToken } from "@/lib/auth/tokens";

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  hasPassword: boolean;
  googleLinked: boolean;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string | null;
  google_sub: string | null;
  email_verified: number;
  display_name: string;
}

function mapUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    emailVerified: Number(row.email_verified) === 1,
    displayName: row.display_name,
    hasPassword: Boolean(row.password_hash),
    googleLinked: Boolean(row.google_sub),
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

export function findUserByEmail(email: string): (AuthUser & { passwordHash: string | null }) | null {
  const row = getDb()
    .prepare(`SELECT * FROM users WHERE email = ?`)
    .get(email) as UserRow | undefined;
  if (!row) return null;
  return { ...mapUser(row), passwordHash: row.password_hash };
}

export function findUserById(id: string): AuthUser | null {
  const row = getDb().prepare(`SELECT * FROM users WHERE id = ?`).get(id) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function findUserByGoogleSub(googleSub: string): AuthUser | null {
  const row = getDb()
    .prepare(`SELECT * FROM users WHERE google_sub = ?`)
    .get(googleSub) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function createEmailUser(options: {
  email: string;
  password: string;
  displayName: string;
  emailVerified: boolean;
}): AuthUser {
  const id = `user:${randomUUID()}`;
  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO users (id, email, password_hash, google_sub, email_verified, display_name, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
    )
    .run(
      id,
      options.email,
      hashPassword(options.password),
      options.emailVerified ? 1 : 0,
      options.displayName.slice(0, 40),
      stamp,
      stamp,
    );
  return findUserById(id)!;
}

export function createGoogleUser(options: {
  email: string;
  googleSub: string;
  displayName: string;
}): AuthUser {
  const existing = findUserByEmail(options.email);
  if (existing) {
    getDb()
      .prepare(
        `UPDATE users SET google_sub = ?, email_verified = 1, updated_at = ? WHERE id = ?`,
      )
      .run(options.googleSub, nowIso(), existing.id);
    return findUserById(existing.id)!;
  }
  const id = `user:${randomUUID()}`;
  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO users (id, email, password_hash, google_sub, email_verified, display_name, created_at, updated_at)
       VALUES (?, ?, NULL, ?, 1, ?, ?, ?)`,
    )
    .run(id, options.email, options.googleSub, options.displayName.slice(0, 40), stamp, stamp);
  return findUserById(id)!;
}

export function markEmailVerified(userId: string): void {
  getDb()
    .prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`)
    .run(nowIso(), userId);
}

export function updatePassword(userId: string, password: string): void {
  getDb()
    .prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .run(hashPassword(password), nowIso(), userId);
}

export function createSession(userId: string): string {
  const token = mintSecretToken();
  const stamp = nowIso();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  getDb()
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(`sess:${randomUUID()}`, userId, hashSecretToken(token), expires, stamp);
  return token;
}

export function userIdForSessionToken(token: string): string | null {
  if (!token) return null;
  const row = getDb()
    .prepare(`SELECT user_id, expires_at FROM sessions WHERE token_hash = ?`)
    .get(hashSecretToken(token)) as { user_id: string; expires_at: string } | undefined;
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    getDb().prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSecretToken(token));
    return null;
  }
  return row.user_id;
}

export function deleteSessionToken(token: string): void {
  if (!token) return;
  getDb().prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSecretToken(token));
}

export function createAuthToken(userId: string, kind: "verify" | "reset", ttlMs: number): string {
  const token = mintSecretToken();
  getDb().prepare(`DELETE FROM auth_tokens WHERE user_id = ? AND kind = ?`).run(userId, kind);
  getDb()
    .prepare(
      `INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      `tok:${randomUUID()}`,
      userId,
      kind,
      hashSecretToken(token),
      new Date(Date.now() + ttlMs).toISOString(),
      nowIso(),
    );
  return token;
}

export function consumeAuthToken(
  token: string,
  kind: "verify" | "reset",
): string | null {
  const row = getDb()
    .prepare(`SELECT id, user_id, expires_at FROM auth_tokens WHERE token_hash = ? AND kind = ?`)
    .get(hashSecretToken(token), kind) as
    | { id: string; user_id: string; expires_at: string }
    | undefined;
  if (!row) return null;
  getDb().prepare(`DELETE FROM auth_tokens WHERE id = ?`).run(row.id);
  if (Date.parse(row.expires_at) <= Date.now()) return null;
  return row.user_id;
}
