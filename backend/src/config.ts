import "dotenv/config";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";

function getOrCreatePersistentFallbackSecret(): string {
  const uid = typeof process.getuid === "function" ? process.getuid() : "local";
  const secretPath = path.join(os.tmpdir(), `cbse-prep-jwt-${uid}.secret`);
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
    const generated = randomBytes(32).toString("hex");
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return randomBytes(32).toString("hex");
  }
}

const runtimeFallbackSecret = getOrCreatePersistentFallbackSecret();

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const configSchema = z.object({
  NODE_ENV: z.preprocess(emptyToUndefined, z.enum(["development", "test", "production"]).default("development")),
  HOST: z.preprocess(emptyToUndefined, z.string().default("0.0.0.0")),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(3000)),
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().default("")),
  JWT_SECRET: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length >= 32 ? val.trim() : runtimeFallbackSecret)),
  JWT_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default("90d")),
  CORS_ORIGINS: z.preprocess(emptyToUndefined, z.string().default("http://localhost:3000,http://localhost:5173")),
  TRUST_PROXY_HOPS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(5).default(1)),
  LOG_LEVEL: z.preprocess(
    emptyToUndefined,
    z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("warn"),
  ),
});

export type AppConfig = z.infer<typeof configSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  return configSchema.parse(source);
}
