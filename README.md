# Behavior Tracker — v2

A small full-stack TypeScript app for tracking weekly student behavior.
Extends the original print-only sheet generator with **authentication, two
user roles (teacher / parent), per-student weekly entries, and notifications**.

The original print-sheet page is unchanged — it still lives at `/` and is the
landing page for everyone, signed-in or not.

---

## What's new in v2

| Page              | Who               | What it does                                            |
| ----------------- | ----------------- | ------------------------------------------------------- |
| `/` (unchanged)   | anyone            | Generate printable weekly behavior sheets               |
| `#/login`         | guests            | Sign in                                                 |
| `#/signup`        | guests            | Create an account as a **teacher** or **parent**        |
| `#/class`         | teachers          | Edit each student's weekly behavior table; saves to API |
| `#/parent`        | parents           | View teacher updates; bell shows new notifications      |
| `#/account`       | signed-in users   | Update display name, change password, sign out         |

A teacher submitting an entry creates a notification for the student's parent.

---

## Architecture

It's a tiny **npm workspaces** monorepo:

```
behavior-tracker/
├── client/        Vite + TypeScript (existing app, preserved + new pages)
└── server/        Express + better-sqlite3 + JWT in httpOnly cookies
```

- **Routing on the client** is **hash-based** (`#/login`, `#/class`, …). This
  is intentional: it means the original `/` route still renders the original
  print-sheet UI exactly as before, with no route-handling collisions.
- **Auth** is JWT in an `httpOnly` cookie (`bt_session`, 7-day TTL). Passwords
  are hashed with bcrypt (`bcryptjs`, pure-JS so no native build needed).
- **DB**: SQLite via `better-sqlite3`. The schema is created on first boot —
  no migration step needed. The DB file lives at `server/data.db`.
- **Roles**: `teacher` and `parent`. Enforced in middleware (`requireRole`)
  and in route logic.

### Linking flow (parent ↔ teacher)

There's no invitation system — instead, the parent gets a **share code**:

1. Parent signs up and creates a student record. The system assigns it a
   7-character share code (e.g. `K8N3PQR`).
2. Parent gives that code to the teacher (in person, via email, etc.).
3. Teacher signs in, opens **My Class**, pastes the share code into the
   "Link" input, and is now linked.
4. Teacher can now save entries for that student. Each save creates a
   notification for the parent.

### Data model

```
users                id, email, password_hash, name, role, created_at
students             id, name, parent_id, share_code (unique), created_at
teacher_students     teacher_id, student_id   (many-to-many)
entries              id, student_id, date (YYYY-MM-DD), listened (yes/no/null),
                     stayed_in_seat (yes/no/null), teacher_initials, notes,
                     teacher_id, created_at, updated_at  UNIQUE(student_id, date)
notifications        id, user_id, message, entry_id, read, created_at
```

### API surface

```
POST   /api/auth/signup            { email, password, name, role }
POST   /api/auth/login             { email, password }
POST   /api/auth/logout
GET    /api/auth/me
PATCH  /api/auth/me                { name?, currentPassword?, newPassword? }

GET    /api/students               (role-aware list)
POST   /api/students               (parent only) { name }
POST   /api/students/link          (teacher only) { shareCode }
DELETE /api/students/:id           (parent: deletes; teacher: unlinks)

GET    /api/entries?studentId&from&to
PUT    /api/entries                (teacher only — upsert)

GET    /api/notifications
POST   /api/notifications/:id/read
POST   /api/notifications/read-all
```

---

## Running locally

### Requirements

- Node.js **20 or newer could have some errors** (for built-in `fetch`, ES2022 features, and
  better-sqlite3 prebuilt binaries).
- npm 8+.

### One-time setup

```sh
npm install
```

This installs the root, `client`, and `server` workspaces in a single pass.

> If `better-sqlite3` fails to install with a build error, your system is
> falling back to source compilation. Install Python 3 and a C++ toolchain
> (Xcode CLT on macOS, `build-essential` on Debian/Ubuntu) and re-run
> `npm install`.

### Start everything in dev mode

```sh
npm run dev
```

This runs the server on **http://localhost:4000** and the Vite dev server on
**http://localhost:5173**. The client proxies `/api/*` requests to the server,
so you only ever need to open `localhost:5173` in the browser.

### Other scripts

```sh
npm run typecheck   # type-check both workspaces, no emit
npm run build       # compile server + build client
npm run start       # run the compiled server (after `npm run build`)
```

### Configuration

The server has sensible local defaults. To override anything, set environment
variables before starting:

| Variable     | Default                       | What it does                          |
| ------------ | ----------------------------- | ------------------------------------- |
| `PORT`       | `4000`                        | Server port                           |
| `JWT_SECRET` | (insecure dev default)        | HMAC secret for JWTs                  |
| `DB_PATH`    | `./data.db`                   | SQLite file path (relative to server) |
| `NODE_ENV`   | `development`                 | `production` requires a real secret   |

In production, `NODE_ENV=production` will refuse to boot if `JWT_SECRET` is
left at its default. Cookies are also marked `secure` only in production.

---

## Project layout

```
behavior-tracker/
├── package.json                       workspaces + concurrent dev script
├── client/
│   ├── package.json
│   ├── vite.config.ts                 dev proxy: /api → :4000
│   ├── index.html
│   └── src/
│       ├── main.ts                    hash router (entry point)
│       ├── style.css                  original styles + v2 additions
│       ├── tracker.ts                 PRESERVED — original date logic
│       ├── api.ts                     typed fetch wrappers
│       ├── auth.ts                    current-user state + ensureAuth()
│       ├── ui.ts                      el() helper, top nav, notification bell
│       └── pages/
│           ├── home.ts                wraps the original tracker UI
│           ├── login.ts
│           ├── signup.ts              role toggle, creates account
│           ├── class.ts               teacher: editable behavior table
│           ├── parent.ts              parent: read-only view + share codes
│           └── account.ts             update name / change password
└── server/
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── index.ts                   Express app
        ├── db.ts                      SQLite schema + types
        ├── auth.ts                    bcrypt + JWT helpers
        ├── env.ts                     env config with defaults
        ├── middleware.ts              attachUser / requireAuth / requireRole
        └── routes/
            ├── auth.routes.ts
            ├── students.routes.ts
            ├── entries.routes.ts
            └── notifications.routes.ts
```

The original `tracker.ts` and the original CSS for the print sheet are
preserved verbatim. New v2 styles are appended at the bottom of `style.css`.
