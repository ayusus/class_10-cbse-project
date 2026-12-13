import { afterEach, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../src/config.js";
import { buildApp } from "../src/app.js";

const config: AppConfig = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 8787,
  DATABASE_URL: "postgres://test:test@localhost:5432/test",
  JWT_SECRET: "test-secret-that-is-at-least-thirty-two-characters",
  JWT_EXPIRES_IN: "1h",
  CORS_ORIGINS: "http://localhost:3000",
  TRUST_PROXY_HOPS: 0,
  LOG_LEVEL: "silent",
};

const pool = {
  query: async () => ({ rows: [], rowCount: 0 }),
} as unknown as Pool;

describe("HTTP API contract", () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("serves only the CBSE Class 10 catalog with SST and Science separated", async () => {
    app = await buildApp({ pool, config });
    const response = await app.inject({ method: "GET", url: "/api/v1/catalog" });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.class).toBe("CBSE Class 10");
    expect(body.compulsorySubjects.map((subject: { id: string }) => subject.id)).toEqual(["english", "math", "science", "sst"]);
    expect(body.languageOptions.map((subject: { id: string }) => subject.id)).toEqual(["french", "hindi-b", "sanskrit"]);
    expect(body.compulsorySubjects.find((subject: { id: string }) => subject.id === "science").code).toBe("086");
    expect(body.compulsorySubjects.find((subject: { id: string }) => subject.id === "sst").code).toBe("087");
  });

  it("rejects protected resource access without a bearer token", async () => {
    app = await buildApp({ pool, config });
    const response = await app.inject({ method: "GET", url: "/api/v1/profile" });
    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe("UNAUTHORIZED");
  });
});
