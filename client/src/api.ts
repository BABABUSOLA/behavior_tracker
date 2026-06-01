// api.ts
// Typed wrappers around the JSON API. Throws ApiError on non-2xx responses.

export type Role = "teacher" | "parent";
export type YesNo = "yes" | "no";

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt: number;
}

export interface Student {
  id: number;
  name: string;
  shareCode: string;
  parent: { id: number; name: string };
  createdAt: number;
}

export interface Entry {
  id: number;
  studentId: number;
  date: string; // YYYY-MM-DD
  listened: YesNo | null;
  stayedInSeat: YesNo | null;
  teacherInitials: string | null;
  notes: string | null;
  teacherId: number;
  updatedAt: number;
}

export interface Notification {
  id: number;
  message: string;
  entryId: number | null;
  read: boolean;
  createdAt: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
  });
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

// ---- Auth ----
export const api = {
  signup: (body: { email: string; password: string; name: string; role: Role }) =>
    request<{ user: User }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),

  me: () => request<{ user: User }>("/api/auth/me"),

  updateMe: (body: {
    name?: string;
    newPassword?: string;
    currentPassword?: string;
  }) =>
    request<{ user: User }>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // ---- Students ----
  listStudents: () => request<{ students: Student[] }>("/api/students"),

  createStudent: (body: { name: string }) =>
    request<{ student: Student }>("/api/students", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  linkStudent: (body: { shareCode: string }) =>
    request<{ student: Student }>("/api/students/link", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  removeStudent: (id: number) =>
    request<{ ok: true }>(`/api/students/${id}`, { method: "DELETE" }),

  // ---- Entries ----
  listEntries: (studentId: number, from?: string, to?: string) => {
    const params = new URLSearchParams({ studentId: String(studentId) });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return request<{ entries: Entry[] }>(`/api/entries?${params.toString()}`);
  },

  upsertEntry: (body: {
    studentId: number;
    date: string;
    listened: YesNo | null;
    stayedInSeat: YesNo | null;
    teacherInitials: string | null;
    notes: string | null;
  }) =>
    request<{ entry: Entry; action: "created" | "updated" }>("/api/entries", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  // ---- Notifications ----
  listNotifications: () =>
    request<{ notifications: Notification[]; unreadCount: number }>(
      "/api/notifications",
    ),

  markNotificationRead: (id: number) =>
    request<{ ok: true }>(`/api/notifications/${id}/read`, { method: "POST" }),

  markAllNotificationsRead: () =>
    request<{ ok: true }>("/api/notifications/read-all", { method: "POST" }),
};
