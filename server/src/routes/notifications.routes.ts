// routes/notifications.routes.ts
// Notifications for the current user.

import { Router } from "express";
import db, { type NotificationRow } from "../db.js";
import { requireAuth } from "../middleware.js";

const router = Router();

interface NotificationDto {
  id: number;
  message: string;
  entryId: number | null;
  read: boolean;
  createdAt: number;
}

function dto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    message: row.message,
    entryId: row.entry_id,
    read: row.read === 1,
    createdAt: row.created_at,
  };
}

router.get("/", requireAuth, (req, res) => {
  const me = req.currentUser!;
  const rows = db
    .prepare<[number], NotificationRow>(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
    )
    .all(me.id);
  const unreadCount = db
    .prepare<[number], { c: number }>(
      "SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0",
    )
    .get(me.id)!.c;
  res.json({ notifications: rows.map(dto), unreadCount });
});

router.post("/:id/read", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const me = req.currentUser!;
  db.prepare(
    "UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?",
  ).run(id, me.id);
  res.json({ ok: true });
});

router.post("/read-all", requireAuth, (req, res) => {
  const me = req.currentUser!;
  db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(me.id);
  res.json({ ok: true });
});

export default router;
