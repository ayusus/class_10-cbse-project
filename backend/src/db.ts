import { PGlite, type PGliteOptions } from "@electric-sql/pglite";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { catalog } from "./catalog.js";
import { INITIAL_SCHEMA_SQL } from "./schemaSql.js";

function loadExplicitPgliteOptions(): PGliteOptions | undefined {
  const candidateDirs: string[] = [
    path.resolve(process.cwd(), "node_modules/@electric-sql/pglite/dist"),
    path.resolve(process.cwd(), "../node_modules/@electric-sql/pglite/dist"),
  ];
  try {
    const req = createRequire(import.meta.url);
    const resolvedEntry = req.resolve("@electric-sql/pglite");
    candidateDirs.unshift(path.dirname(resolvedEntry));
  } catch {
    // Fallback to cwd-relative node_modules candidates
  }

  for (const dir of candidateDirs) {
    const wasmPath = path.join(dir, "pglite.wasm");
    const dataPath = path.join(dir, "pglite.data");
    if (fs.existsSync(wasmPath) && fs.existsSync(dataPath)) {
      try {
        const wasmBytes = fs.readFileSync(wasmPath);
        const dataBytes = fs.readFileSync(dataPath);
        return {
          wasmModule: new WebAssembly.Module(wasmBytes),
          fsBundle: new Blob([dataBytes]),
        };
      } catch {
        // Try next candidate or default loader
      }
    }
  }
  return undefined;
}

function createPgliteInstance(dataDir?: string): PGlite {
  if (dataDir) {
    return new PGlite(dataDir);
  }
  if (process.env.VERCEL) {
    const explicitOpts = loadExplicitPgliteOptions();
    if (explicitOpts) {
      return new PGlite(explicitOpts);
    }
  }
  return new PGlite();
}

class PGlitePoolAdapter {
  private db: PGlite;
  private readonly dataDir?: string | undefined;
  private lock: Promise<void> = Promise.resolve();
  private readyChecked = false;

  constructor(dataDir?: string) {
    this.dataDir = dataDir;
    this.cleanStalePid();
    this.db = createPgliteInstance(dataDir);
  }

  private cleanStalePid(): void {
    if (!this.dataDir) return;
    const pidPath = path.join(this.dataDir, "postmaster.pid");
    try {
      if (fs.existsSync(pidPath)) {
        fs.unlinkSync(pidPath);
      }
    } catch {
      // Ignore unlink race
    }
  }

  private async ensureReady(): Promise<void> {
    if (this.readyChecked) return;
    try {
      await this.db.waitReady;
      this.readyChecked = true;
    } catch {
      // Recover cleanly if a previous ungraceful shutdown left corrupted local PGDATA
      if (this.dataDir) {
        try {
          fs.rmSync(this.dataDir, { recursive: true, force: true });
        } catch {
          // Ignore cleanup errors
        }
        try {
          this.db = new PGlite(this.dataDir);
          await this.db.waitReady;
          this.readyChecked = true;
          return;
        } catch {
          // Final fallback to in-memory PGlite so server never crashes
        }
      }
      this.db = createPgliteInstance();
      await this.db.waitReady;
      this.readyChecked = true;
    }
  }

  private async enqueue<T>(task: () => Promise<T>): Promise<T> {
    const prev = this.lock;
    let release!: () => void;
    this.lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      await this.ensureReady();
      return await task();
    } finally {
      release();
    }
  }

  private async runQuery<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<Row>> {
    await this.ensureReady();
    const result = await this.db.query<Row>(text, values ? [...values] : undefined);
    return {
      rows: result.rows,
      rowCount: result.affectedRows ?? result.rows.length,
      command: "",
      oid: 0,
      fields: [],
    };
  }

  async query<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<Row>> {
    return this.enqueue(() => this.runQuery<Row>(text, values));
  }

  async exec(sql: string): Promise<void> {
    return this.enqueue(async () => {
      await this.db.exec(sql);
    });
  }

  async connect(): Promise<PoolClient> {
    const prev = this.lock;
    let releaseLock!: () => void;
    this.lock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    await prev;
    await this.ensureReady();

    let released = false;
    const client = {
      query: <Row extends QueryResultRow = QueryResultRow>(
        text: string,
        values?: readonly unknown[],
      ) => this.runQuery<Row>(text, values),
      release: () => {
        if (!released) {
          released = true;
          releaseLock();
        }
      },
    };
    return client as unknown as PoolClient;
  }

  async end(): Promise<void> {
    await this.db.close();
  }
}

export function createPglitePool(): Pool {
  // On Vercel serverless functions, use fast in-memory PGlite to avoid /tmp lock collisions across concurrent lambdas
  if (process.env.VERCEL) {
    return new PGlitePoolAdapter() as unknown as Pool;
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : "local";
  const dataDir = path.join(os.tmpdir(), `cbse-pglite-data-${uid}`);
  return new PGlitePoolAdapter(dataDir) as unknown as Pool;
}

export function createPool(connectionString: string): Pool {
  if (connectionString && connectionString.trim().length > 0) {
    return new Pool({
      connectionString,
      max: 12,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_000,
      application_name: "cbse-class10-prep-api",
    });
  }
  return createPglitePool();
}

export async function createResilientPool(connectionString: string): Promise<Pool> {
  if (!connectionString || connectionString.trim().length === 0) {
    return createPglitePool();
  }
  const pgPool = createPool(connectionString);
  try {
    await pgPool.query("SELECT 1");
    return pgPool;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`PostgreSQL at DATABASE_URL unavailable (${msg}); falling back to embedded PGlite.`);
    try {
      await pgPool.end();
    } catch {
      // Ignore pool teardown errors
    }
    return createPglitePool();
  }
}

export async function initializeDatabase(pool: Pool): Promise<void> {
  const sql = INITIAL_SCHEMA_SQL;

  if (pool instanceof PGlitePoolAdapter) {
    await pool.exec(sql);
  } else {
    await pool.query(sql);
  }

  // Ensure pre-existing databases cleanly support Hindi Course A, 6-mark questions, and per-subject target percentages
  const constraintUpgrades = [
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subject_targets JSONB NOT NULL DEFAULT '{}'::jsonb`,
    `ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_second_language_check`,
    `ALTER TABLE profiles ADD CONSTRAINT profiles_second_language_check CHECK (second_language IN ('french', 'hindi-a', 'hindi-b', 'sanskrit'))`,
    `ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_marks_check`,
    `ALTER TABLE questions ADD CONSTRAINT questions_marks_check CHECK (marks IN (1, 2, 3, 4, 5, 6))`,
    `ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_task_type_check`,
    `ALTER TABLE tasks ADD CONSTRAINT tasks_task_type_check CHECK (task_type IN ('Homework','Sample Paper','PYQ Drill','Revision','Pre-Board / Unit Test','Portfolio / Internal','Map & Diagram Practice','Paper: Solve','Paper: Read','Paper: Solved','Paper: Read Done','Chapter Target','Study Target'))`,
  ];
  for (const stmt of constraintUpgrades) {
    try {
      await pool.query(stmt);
    } catch {
      // Constraint already matches or table freshly created
    }
  }

  await inTransaction(pool, async (client) => {
    for (const subject of catalog.subjects) {
      await client.query(
        `INSERT INTO subjects (id, name, code, theory_marks, internal_marks, is_compulsory)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           code = EXCLUDED.code,
           theory_marks = EXCLUDED.theory_marks,
           internal_marks = EXCLUDED.internal_marks,
           is_compulsory = EXCLUDED.is_compulsory`,
        [
          subject.id,
          subject.name,
          subject.code,
          subject.theoryMarks,
          subject.internalMarks,
          catalog.compulsory.includes(subject.id),
        ],
      );

      let sortOrder = 0;
      for (const unit of subject.units) {
        for (const chapter of unit.chapters) {
          sortOrder += 1;
          await client.query(
            `INSERT INTO chapters (id, subject_id, unit_name, unit_marks, name, high_yield, deleted_note, sort_order)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (id) DO UPDATE SET
               subject_id = EXCLUDED.subject_id,
               unit_name = EXCLUDED.unit_name,
               unit_marks = EXCLUDED.unit_marks,
               name = EXCLUDED.name,
               high_yield = EXCLUDED.high_yield,
               deleted_note = EXCLUDED.deleted_note,
               sort_order = EXCLUDED.sort_order`,
            [
              chapter.id,
              subject.id,
              unit.unit,
              unit.marks,
              chapter.name,
              chapter.highYield,
              chapter.deletedNote ?? null,
              sortOrder,
            ],
          );
        }
      }
    }
  });
}

export async function inTransaction<T>(pool: Pool, action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function query<Row extends QueryResultRow = QueryResultRow>(
  pool: Pool,
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  return pool.query<Row>(text, [...values]);
}
