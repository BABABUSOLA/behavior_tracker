// routes/auth.routes.ts
// Authentication endpoints.

import { Router } from "express";
import { z } from "zod";
import db, { type UserRow } from "../db.js";
import {
  COOKIE_MAX_AGE_MS,
  COOKIE_NAME,
  hashPassword,
  signSession,
  verifyPassword,
} from "../auth.js";
import { requireAuth } from "../middleware.js";
import { NODE_ENV } from "../env.js";

const router = Router();

const SignupBody = z.object({
  email: z.string().email().max(120),
  password: z.string().min(8).max(120),
  name: z.string().min(1).max(80),
  role: z.enum(["teacher", "parent"]),
});

const LoginBody = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(120),
});

const PatchMeBody = z.object({
  name: z.string().min(1).max(80).optional(),
  newPassword: z.string().min(8).max(120).optional(),
  currentPassword: z.string().min(1).max(120).optional(),
});

function sanitize(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.created_at,
  };
}

function setSessionCookie(res: import("express").Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: NODE_ENV === "production",
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });
}

router.post("/signup", async (req, res) => {
  const parsed = SignupBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
    return;
  }
  const { email, password, name, role } = parsed.data;

  const existing = db
    .prepare<[string], UserRow>("SELECT * FROM users WHERE email = ?")
    .get(email);
  if (existing) {
    res.status(409).json({ error: "An account with that email already exists" });
    return;
  }

  const password_hash = await hashPassword(password);
  const now = Date.now();
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, role, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(email, password_hash, name, role, now);
  const userId = Number(result.lastInsertRowid);

  const token = signSession({ userId, role });
  setSessionCookie(res, token);

  const user = db
    .prepare<[number], UserRow>("SELECT * FROM users WHERE id = ?")
    .get(userId)!;
  res.status(201).json({ user: sanitize(user) });
});

router.post("/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { email, password } = parsed.data;

  const user = db
    .prepare<[string], UserRow>("SELECT * FROM users WHERE email = ?")
    .get(email);
  if (!user) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signSession({ userId: user.id, role: user.role });
  setSessionCookie(res, token);
  res.json({ user: sanitize(user) });
});

router.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: "/" });
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: sanitize(req.currentUser!) });
});

router.patch("/me", requireAuth, async (req, res) => {
  const parsed = PatchMeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const me = req.currentUser!;
  const { name, newPassword, currentPassword } = parsed.data;

  if (newPassword !== undefined) {
    if (!currentPassword) {
      res.status(400).json({ error: "Current password is required to change password" });
      return;
    }
    const ok = await verifyPassword(currentPassword, me.password_hash);
    if (!ok) {
      res.status(400).json({ error: "Current password is incorrect" });
      return;
    }
  }

  if (name !== undefined) {
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, me.id);
  }
  if (newPassword !== undefined) {
    const hash = await hashPassword(newPassword);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, me.id);
  }

  const updated = db
    .prepare<[number], UserRow>("SELECT * FROM users WHERE id = ?")
    .get(me.id)!;
  res.json({ user: sanitize(updated) });
});

export default router;
