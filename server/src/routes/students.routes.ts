// routes/students.routes.ts
// Student management: parents create them, teachers link via share code.

import { Router } from "express";
import { z } from "zod";
import db, { makeShareCode, type StudentRow } from "../db.js";
import { requireAuth, requireRole } from "../middleware.js";

const router = Router();

const CreateStudentBody = z.object({
  name: z.string().min(1).max(80),
});

const LinkBody = z.object({
  shareCode: z.string().min(4).max(16),
});

interface StudentDto {
  id: number;
  name: string;
  shareCode: string;
  parent: { id: number; name: string };
  createdAt: number;
}

function dto(row: StudentRow, parent: { id: number; name: string }): StudentDto {
  return {
    id: row.id,
    name: row.name,
    shareCode: row.share_code,
    parent,
    createdAt: row.created_at,
  };
}

/** GET /api/students — role-aware list. */
router.get("/", requireAuth, (req, res) => {
  const me = req.currentUser!;
  if (me.role === "parent") {
    const rows = db
      .prepare<[number], StudentRow>(
        "SELECT * FROM students WHERE parent_id = ? ORDER BY created_at DESC",
      )
      .all(me.id);
    res.json({
      students: rows.map((r) => dto(r, { id: me.id, name: me.name })),
    });
    return;
  }
  // teacher: students linked via teacher_students
  const rows = db
    .prepare<
      [number],
      StudentRow & { parent_name: string }
    >(
      `SELECT s.*, u.name AS parent_name
       FROM students s
       JOIN teacher_students ts ON ts.student_id = s.id
       JOIN users u ON u.id = s.parent_id
       WHERE ts.teacher_id = ?
       ORDER BY ts.created_at DESC`,
    )
    .all(me.id);
  res.json({
    students: rows.map((r) =>
      dto(r, { id: r.parent_id, name: r.parent_name }),
    ),
  });
});

/** POST /api/students — parents only. */
router.post("/", requireRole("parent"), (req, res) => {
  const parsed = CreateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const me = req.currentUser!;
  const now = Date.now();
  // Ensure unique share code (very unlikely collision but be safe).
  let code = makeShareCode();
  for (let i = 0; i < 5; i++) {
    const exists = db
      .prepare("SELECT 1 FROM students WHERE share_code = ?")
      .get(code);
    if (!exists) break;
    code = makeShareCode();
  }
  const result = db
    .prepare(
      `INSERT INTO students (name, parent_id, share_code, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(parsed.data.name, me.id, code, now);
  const student = db
    .prepare<[number], StudentRow>("SELECT * FROM students WHERE id = ?")
    .get(Number(result.lastInsertRowid))!;
  res.status(201).json({
    student: dto(student, { id: me.id, name: me.name }),
  });
});

/** POST /api/students/link — teacher uses a share code to link to a student. */
router.post("/link", requireRole("teacher"), (req, res) => {
  const parsed = LinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const me = req.currentUser!;
  const code = parsed.data.shareCode.toUpperCase().trim();

  const student = db
    .prepare<[string], StudentRow>("SELECT * FROM students WHERE share_code = ?")
    .get(code);
  if (!student) {
    res.status(404).json({ error: "No student with that share code" });
    return;
  }
  const existing = db
    .prepare(
      "SELECT 1 FROM teacher_students WHERE teacher_id = ? AND student_id = ?",
    )
    .get(me.id, student.id);
  if (existing) {
    res.status(409).json({ error: "You're already linked to this student" });
    return;
  }
  db.prepare(
    `INSERT INTO teacher_students (teacher_id, student_id, created_at)
     VALUES (?, ?, ?)`,
  ).run(me.id, student.id, Date.now());

  const parent = db
    .prepare<[number], { id: number; name: string }>(
      "SELECT id, name FROM users WHERE id = ?",
    )
    .get(student.parent_id)!;
  res.status(201).json({ student: dto(student, parent) });
});

/** DELETE /api/students/:id — parent removes their student. */
router.delete("/:id", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const me = req.currentUser!;
  const student = db
    .prepare<[number], StudentRow>("SELECT * FROM students WHERE id = ?")
    .get(id);
  if (!student) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  // Only the parent who owns the student can delete it.
  if (me.role === "parent" && student.parent_id === me.id) {
    db.prepare("DELETE FROM students WHERE id = ?").run(id);
    res.json({ ok: true });
    return;
  }
  // A teacher may unlink themselves but not delete the student record.
  if (me.role === "teacher") {
    db.prepare(
      "DELETE FROM teacher_students WHERE teacher_id = ? AND student_id = ?",
    ).run(me.id, id);
    res.json({ ok: true });
    return;
  }
  res.status(403).json({ error: "Forbidden" });
});

export default router;
