import type { FastifyInstance } from "fastify";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createResilientPool, initializeDatabase } from "./db.js";

let appPromise: Promise<{ app: FastifyInstance; pool: Pool }> | null = null;

async function getInitializedApp(): Promise<{ app: FastifyInstance; pool: Pool }> {
  if (!appPromise) {
    appPromise = (async () => {
      const config = loadConfig();
      const pool = await createResilientPool(config.DATABASE_URL);
      await initializeDatabase(pool);
      const app = await buildApp({ pool, config });
      await app.ready();
      return { app, pool };
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const { app } = await getInitializedApp();
    await new Promise<void>((resolve) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      app.server.emit("request", req, res);
    });
  } catch (err) {
    console.error("Serverless request handler failed:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "Internal server initialization error.",
          code: "SERVER_INIT_ERROR",
        }),
      );
    }
  }
}

// Start standalone HTTP listener only outside Vercel serverless runtime
if (!process.env.VERCEL) {
  getInitializedApp()
    .then(async ({ app, pool }) => {
      const config = loadConfig();
      try {
        await app.listen({ host: config.HOST, port: config.PORT });
      } catch (error) {
        app.log.error(error);
        await pool.end();
        process.exitCode = 1;
      }

      for (const signal of ["SIGINT", "SIGTERM"] as const) {
        process.on(signal, async () => {
          await app.close();
          await pool.end();
          process.exit(0);
        });
      }
    })
    .catch((err) => {
      console.error("Failed to start API server:", err);
      process.exit(1);
    });
}
