// middleware.ts
// Auth middleware. Decorates the request with a `currentUser` field.

import type { NextFunction, Request, Response } from "express";
import { COOKIE_NAME, verifySession, type SessionPayload } from "./auth.js";
import db, { type Role, type UserRow } from "./db.js";

declare module "express-serve-static-core" {
  interface Request {
    currentUser?: UserRow;
    session?: SessionPayload;
  }
}

const findUserById = db.prepare<[number], UserRow>(
  "SELECT * FROM users WHERE id = ?",
);

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (typeof token === "string" && token.length > 0) {
    const session = verifySession(token);
    if (session) {
      const user = findUserById.get(session.userId);
      if (user) {
        req.currentUser = user;
        req.session = session;
      }
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

export function requireRole(role: Role) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.currentUser) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (req.currentUser.role !== role) {
      res.status(403).json({ error: `Requires role: ${role}` });
      return;
    }
    next();
  };
}
