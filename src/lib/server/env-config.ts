/**
 * Server-side environment validation and configuration.
 * Loaded once at startup; fails fast in production if critical config missing.
 * Never falls back to mock in production.
 */

export interface ServerEnvConfig {
  nodeEnv: "development" | "production" | "test";
  databaseUrl: string | null;
  adminApiMode: "mock" | "http";
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  mockAllowed: boolean;
  validateStartup(): void;
}

function validateEnv(): ServerEnvConfig {
  const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
  const isProduction = nodeEnv === "production";
  const isDevelopment = nodeEnv === "development";
  const isTest = nodeEnv === "test";

  if (!["development", "production", "test"].includes(nodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV: "${nodeEnv}". Must be "development", "production", or "test".`
    );
  }

  const databaseUrl = process.env.DATABASE_URL?.trim() || null;
  const mockModeEnv = process.env.NEXT_PUBLIC_ADMIN_API_MODE?.trim().toLowerCase();

  // Production: mock forbidden
  const mockAllowed = isDevelopment || isTest;

  // Determine admin API mode: DB-backed HTTP is default in all normal environments (including local PGlite dev)
  let adminApiMode: "mock" | "http" = "http";
  if (!isProduction && mockModeEnv === "mock") {
    adminApiMode = "mock";
  }

  return {
    nodeEnv: nodeEnv as "development" | "production" | "test",
    databaseUrl,
    adminApiMode,
    isProduction,
    isDevelopment,
    isTest,
    mockAllowed,
    validateStartup() {
      if (this.isProduction) {
        if (!databaseUrl) {
          throw new Error(
            "CRITICAL: Production requires DATABASE_URL. PGlite fallback is disabled in production."
          );
        }
        if (this.adminApiMode === "mock") {
          throw new Error(
            "CRITICAL: Mock admin API mode is not allowed in production."
          );
        }
        if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.trim().length < 16) {
          throw new Error(
            "CRITICAL: Production requires AUTH_SECRET with at least 16 characters."
          );
        }
      }

      if (this.isTest && !databaseUrl) {
        console.warn(
          "WARNING: Test mode without DATABASE_URL will use PGlite."
        );
      }
    },
  };
}

let __serverEnvConfig: ServerEnvConfig | null = null;

export function getServerEnvConfig(): ServerEnvConfig {
  if (!__serverEnvConfig) {
    const candidate = validateEnv();
    candidate.validateStartup();
    __serverEnvConfig = candidate;
  }
  return __serverEnvConfig;
}

export function resetServerEnvConfig(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("resetServerEnvConfig() can only be called in test mode.");
  }
  __serverEnvConfig = null;
}