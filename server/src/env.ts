// env.ts
// Centralized environment configuration with sane local defaults.

const DEFAULT_SECRET = "dev-only-secret-please-change-in-production";

export const PORT = Number(process.env.PORT ?? 4000);
export const JWT_SECRET = process.env.JWT_SECRET ?? DEFAULT_SECRET;
export const NODE_ENV = process.env.NODE_ENV ?? "development";
export const DB_PATH = process.env.DB_PATH ?? "./data.db";

if (NODE_ENV === "production" && JWT_SECRET === DEFAULT_SECRET) {
  // eslint-disable-next-line no-console
  console.error(
    "[FATAL] JWT_SECRET is set to its insecure default in production. Set the JWT_SECRET environment variable.",
  );
  process.exit(1);
}

if (JWT_SECRET === DEFAULT_SECRET) {
  // eslint-disable-next-line no-console
  console.warn(
    "[warn] Using the default development JWT secret. Set JWT_SECRET to override for non-local use.",
  );
}
