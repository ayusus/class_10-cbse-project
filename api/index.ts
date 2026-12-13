import type { FastifyInstance } from "fastify";
import type { IncomingMessage, ServerResponse } from "node:http";
import { buildApp } from "../backend/src/app.js";
import { loadConfig } from "../backend/src/config.js";
import { createResilientPool, initializeDatabase } from "../backend/src/db.js";

let appPromise: Promise<FastifyInstance> | null = null;

async function getFastifyApp(): Promise<FastifyInstance> {
  if (!appPromise) {
    appPromise = (async () => {
      const config = loadConfig();
      const pool = await createResilientPool(config.DATABASE_URL);
      await initializeDatabase(pool);
      const app = await buildApp({ pool, config });
      await app.ready();
      return app;
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getFastifyApp();
    await new Promise<void>((resolve) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      app.server.emit("request", req, res);
    });
  } catch (err) {
    console.error("API serverless handler error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "API handler failed to initialize.",
          code: "FUNCTION_INIT_ERROR",
        }),
      );
    }
  }
}
