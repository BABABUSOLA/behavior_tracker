// auth.ts
// Client-side current-user state. Cached in memory for the session.

import { api, ApiError, type User } from "./api.ts";

let cachedUser: User | null | undefined; // undefined = not yet loaded

/** Returns the current user, loading from /api/auth/me on first call. */
export async function getCurrentUser(): Promise<User | null> {
  if (cachedUser !== undefined) return cachedUser;
  try {
    const { user } = await api.me();
    cachedUser = user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      cachedUser = null;
    } else {
      throw err;
    }
  }
  return cachedUser;
}

export function setCurrentUser(user: User | null): void {
  cachedUser = user;
}

/**
 * Redirect to /#/login if the user is not signed in or doesn't have the
 * required role. Returns the user when authorized.
 */
export async function ensureAuth(role?: "teacher" | "parent"): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user) {
    location.hash = "#/login";
    return null;
  }
  if (role && user.role !== role) {
    location.hash = user.role === "teacher" ? "#/class" : "#/parent";
    return null;
  }
  return user;
}
