// routes/entries.routes.ts
// Behavior entries: teacher upserts, both roles read.

import { Router } from "express";
import { z } from "zod";
import db, { type EntryRow, type StudentRow } from "../db.js";
import { requireAuth, requireRole } from "../middleware.js";

const router = Router();

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const UpsertBody = z.object({
  studentId: z.number().int().positive(),
  date: z.string().regex(ISO_DATE, "Date must be YYYY-MM-DD"),
  listened: z.enum(["yes", "no"]).nullable().optional(),
  stayedInSeat: z.enum(["yes", "no"]).nullable().optional(),
  teacherInitials: z.string().max(8).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

const ListQuery = z.object({
  studentId: z.coerce.number().int().positive(),
  from: z.string().regex(ISO_DATE).optional(),
  to: z.string().regex(ISO_DATE).optional(),
});

interface EntryDto {
  id: number;
  studentId: number;
  date: string;
  listened: "yes" | "no" | null;
  stayedInSeat: "yes" | "no" | null;
  teacherInitials: string | null;
  notes: string | null;
  teacherId: number;
  updatedAt: number;
}

function dto(row: EntryRow): EntryDto {
  return {
    id: row.id,
    studentId: row.student_id,
    date: row.date,
    listened: row.listened,
    stayedInSeat: row.stayed_in_seat,
    teacherInitials: row.teacher_initials,
    notes: row.notes,
    teacherId: row.teacher_id,
    updatedAt: row.updated_at,
  };
}

/** Authorization helper: can the current user access entries for this student? */
function canAccessStudent(userId: number, role: "teacher" | "parent", studentId: number): boolean {
  const student = db
    .prepare<[number], StudentRow>("SELECT * FROM students WHERE id = ?")
    .get(studentId);
  if (!student) return false;
  if (role === "parent") return student.parent_id === userId;
  // teacher: must be linked
  const linked = db
    .prepare(
      "SELECT 1 FROM teacher_students WHERE teacher_id = ? AND student_id = ?",
    )
    .get(userId, studentId);
  return Boolean(linked);
}

/** GET /api/entries?studentId=...&from=...&to=... */
router.get("/", requireAuth, (req, res) => {
  const parsed = ListQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const { studentId, from, to } = parsed.data;
  const me = req.currentUser!;
  if (!canAccessStudent(me.id, me.role, studentId)) {
    res.status(403).json({ error: "Not authorized for this student" });
    return;
  }

  const clauses = ["student_id = ?"];
  const args: (string | number)[] = [studentId];
  if (from) {
    clauses.push("date >= ?");
    args.push(from);
  }
  if (to) {
    clauses.push("date <= ?");
    args.push(to);
  }
  const sql = `SELECT * FROM entries WHERE ${clauses.join(" AND ")} ORDER BY date ASC`;
  const rows = db.prepare<typeof args, EntryRow>(sql).all(...args);
  res.json({ entries: rows.map(dto) });
});

/** PUT /api/entries — upsert (teacher only). */
router.put("/", requireRole("teacher"), (req, res) => {
  const parsed = UpsertBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
    return;
  }
  const me = req.currentUser!;
  const {
    studentId,
    date,
    listened = null,
    stayedInSeat = null,
    teacherInitials = null,
    notes = null,
  } = parsed.data;

  if (!canAccessStudent(me.id, me.role, studentId)) {
    res.status(403).json({ error: "You are not linked to this student" });
    return;
  }

  const student = db
    .prepare<[number], StudentRow>("SELECT * FROM students WHERE id = ?")
    .get(studentId)!;

  const now = Date.now();
  const existing = db
    .prepare<[number, string], EntryRow>(
      "SELECT * FROM entries WHERE student_id = ? AND date = ?",
    )
    .get(studentId, date);

  let entryId: number;
  let action: "created" | "updated";
  if (existing) {
    db.prepare(
      `UPDATE entries
         SET listened = ?, stayed_in_seat = ?, teacher_initials = ?, notes = ?,
             teacher_id = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      listened,
      stayedInSeat,
      teacherInitials,
      notes,
      me.id,
      now,
      existing.id,
    );
    entryId = existing.id;
    action = "updated";
  } else {
    const result = db
      .prepare(
        `INSERT INTO entries
           (student_id, date, listened, stayed_in_seat, teacher_initials, notes,
            teacher_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        studentId,
        date,
        listened,
        stayedInSeat,
        teacherInitials,
        notes,
        me.id,
        now,
        now,
      );
    entryId = Number(result.lastInsertRowid);
    action = "created";
  }

  // Notify the parent.
  const verb = action === "created" ? "added" : "updated";
  const message = `${me.name} ${verb} a behavior entry for ${student.name} on ${date}.`;
  db.prepare(
    `INSERT INTO notifications (user_id, message, entry_id, created_at)
     VALUES (?, ?, ?, ?)`,
  ).run(student.parent_id, message, entryId, now);

  const entry = db
    .prepare<[number], EntryRow>("SELECT * FROM entries WHERE id = ?")
    .get(entryId)!;
  res.json({ entry: dto(entry), action });
});

export default router;
