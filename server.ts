import express from "express";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "./backend/src/app.js";
import { loadConfig } from "./backend/src/config.js";
import { createResilientPool, initializeDatabase } from "./backend/src/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function createExpressApp() {
  const config = loadConfig();
  const pool = await createResilientPool(config.DATABASE_URL);
  await initializeDatabase(pool);

  const fastifyApp = await buildApp({ pool, config });
  await fastifyApp.ready();

  const app = express();
  app.set("trust proxy", config.TRUST_PROXY_HOPS);

  // Forward API and health routes directly into Fastify without parsing body twice
  app.use((req, res, next) => {
    if (req.url === "/health" || req.url.startsWith("/api/")) {
      fastifyApp.server.emit("request", req, res);
      return;
    }
    next();
  });

  const distDir = path.resolve(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production" && fs.existsSync(distDir);

  if (isProd || process.env.VERCEL) {
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const [{ createServer: createViteServer }, { default: react }, { default: tailwindcss }] = await Promise.all([
      import("vite"),
      import("@vitejs/plugin-react"),
      import("@tailwindcss/vite"),
    ]);
    const uid = typeof process.getuid === "function" ? process.getuid() : "dev";
    const vite = await createViteServer({
      configFile: false,
      root: __dirname,
      cacheDir: path.join(os.tmpdir(), `cbse-vite-cache-${uid}`),
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          "@": path.resolve(__dirname, "src"),
          "@backend": path.resolve(__dirname, "backend/src"),
        },
      },
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  return { app, config, fastifyApp, pool };
}

let vercelAppPromise: Promise<ReturnType<typeof express>> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!vercelAppPromise) {
    vercelAppPromise = createExpressApp().then((ctx) => ctx.app).catch((err) => {
      vercelAppPromise = null;
      throw err;
    });
  }
  const app = await vercelAppPromise;
  await new Promise<void>((resolve) => {
    res.once("finish", resolve);
    res.once("close", resolve);
    app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  });
}

if (!process.env.VERCEL) {
  createExpressApp()
    .then(({ app, config, fastifyApp, pool }) => {
      const port = 3000;
      const host = config.HOST || "0.0.0.0";
      const server = app.listen(port, host, () => {
        console.log(`Class 10 Board Prep running on http://${host}:${port}`);
      });

      const shutdown = async () => {
        const forceExit = setTimeout(() => process.exit(0), 600);
        forceExit.unref();
        try {
          server.closeAllConnections?.();
          server.close();
          await Promise.race([
            Promise.allSettled([fastifyApp.close(), pool.end()]),
            new Promise((r) => setTimeout(r, 400)),
          ]);
        } finally {
          process.exit(0);
        }
      };

      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}
