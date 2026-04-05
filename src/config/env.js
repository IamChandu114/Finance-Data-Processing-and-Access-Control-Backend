import { resolve } from "node:path";

const DEFAULT_PORT = 3000;
const DEFAULT_SESSION_TTL_HOURS = 8;
const DEFAULT_BODY_LIMIT_BYTES = 1024 * 1024;

export function resolveConfig(overrides = {}) {
  const rootDir = overrides.rootDir ?? process.cwd();

  return {
    appName: "Finance Data Processing and Access Control Backend",
    port: Number.parseInt(process.env.PORT ?? overrides.port ?? `${DEFAULT_PORT}`, 10),
    databasePath:
      overrides.databasePath ??
      process.env.DATABASE_PATH ??
      resolve(rootDir, "data", "finance.db"),
    sessionTtlHours: Number.parseInt(
      process.env.SESSION_TTL_HOURS ?? overrides.sessionTtlHours ?? `${DEFAULT_SESSION_TTL_HOURS}`,
      10,
    ),
    bodyLimitBytes: Number.parseInt(
      process.env.BODY_LIMIT_BYTES ?? overrides.bodyLimitBytes ?? `${DEFAULT_BODY_LIMIT_BYTES}`,
      10,
    ),
    seedDemoData: overrides.seedDemoData ?? process.env.SEED_DEMO_DATA !== "false",
  };
}
