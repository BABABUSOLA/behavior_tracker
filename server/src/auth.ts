// auth.ts
// Password hashing and JWT issuing/verification.

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "./env.js";
import type { Role } from "./db.js";

export interface SessionPayload {
  userId: number;
  role: Role;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // one week

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(plain, hashed);
}

export function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL_SECONDS });
}

export function verifySession(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded !== "object" || decoded === null) return null;
    const obj = decoded as Record<string, unknown>;
    if (typeof obj.userId !== "number") return null;
    if (obj.role !== "teacher" && obj.role !== "parent") return null;
    return { userId: obj.userId, role: obj.role };
  } catch {
    return null;
  }
}

export const COOKIE_NAME = "bt_session";
export const COOKIE_MAX_AGE_MS = TOKEN_TTL_SECONDS * 1000;
