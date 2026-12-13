import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import express from "express";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { buildApp } from "./backend/src/app.js";
import { loadConfig } from "./backend/src/config.js";
import { createResilientPool, initializeDatabase } from "./backend/src/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function start(): Promise<void> {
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

  if (isProd) {
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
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
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
