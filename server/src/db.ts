// db.ts
// SQLite database setup. Uses better-sqlite3 for synchronous access.

import Database from "better-sqlite3";
import { DB_PATH } from "./env.js";

export type Role = "teacher" | "parent";
export type YesNo = "yes" | "no" | null;

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: Role;
  created_at: number;
}

export interface StudentRow {
  id: number;
  name: string;
  parent_id: number;
  share_code: string;
  created_at: number;
}

export interface EntryRow {
  id: number;
  student_id: number;
  date: string; // YYYY-MM-DD
  listened: YesNo;
  stayed_in_seat: YesNo;
  teacher_initials: string | null;
  notes: string | null;
  teacher_id: number;
  created_at: number;
  updated_at: number;
}

export interface NotificationRow {
  id: number;
  user_id: number;
  message: string;
  entry_id: number | null;
  read: number; // 0 / 1
  created_at: number;
}

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Schema. Idempotent — safe to run on every startup.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    email           TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash   TEXT NOT NULL,
    name            TEXT NOT NULL,
    role            TEXT NOT NULL CHECK (role IN ('teacher','parent')),
    created_at      INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    parent_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    share_code      TEXT NOT NULL UNIQUE,
    created_at      INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS teacher_students (
    teacher_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    created_at      INTEGER NOT NULL,
    PRIMARY KEY (teacher_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS entries (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id        INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date              TEXT NOT NULL,
    listened          TEXT CHECK (listened IN ('yes','no') OR listened IS NULL),
    stayed_in_seat    TEXT CHECK (stayed_in_seat IN ('yes','no') OR stayed_in_seat IS NULL),
    teacher_initials  TEXT,
    notes             TEXT,
    teacher_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at        INTEGER NOT NULL,
    updated_at        INTEGER NOT NULL,
    UNIQUE (student_id, date)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message     TEXT NOT NULL,
    entry_id    INTEGER REFERENCES entries(id) ON DELETE SET NULL,
    read        INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_entries_student_date ON entries(student_id, date);
  CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, read);
`);

export default db;

/** Generate a short share code (uppercase letters + digits, 7 chars). */
export function makeShareCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid confusion
  let out = "";
  for (let i = 0; i < 7; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
