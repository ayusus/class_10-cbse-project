import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { catalog } from "../src/catalog.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL before running migrations.");
const pool = new Pool({ connectionString });
const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");

try {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const applied = new Set((await pool.query<{ filename: string }>("SELECT filename FROM schema_migrations")).rows.map((row) => row.filename));
  const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
  for (const filename of files) {
    if (applied.has(filename)) continue;
    const sql = await readFile(path.join(directory, filename), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [filename]);
      await client.query("COMMIT");
      console.info(`Applied ${filename}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  for (const [subjectIndex, subject] of catalog.subjects.entries()) {
    await pool.query(
      `INSERT INTO subjects (id,name,code,theory_marks,internal_marks,is_compulsory)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET name=$2,code=$3,theory_marks=$4,internal_marks=$5,is_compulsory=$6,enabled=true`,
      [subject.id, subject.name, subject.code, subject.theoryMarks, subject.internalMarks, catalog.compulsory.includes(subject.id)],
    );
    let chapterIndex = 0;
    for (const unit of subject.units) {
      for (const chapter of unit.chapters) {
        await pool.query(
          `INSERT INTO chapters (id,subject_id,unit_name,unit_marks,name,high_yield,deleted_note,sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (id) DO UPDATE SET subject_id=$2,unit_name=$3,unit_marks=$4,name=$5,
             high_yield=$6,deleted_note=$7,sort_order=$8`,
          [chapter.id, subject.id, unit.unit, unit.marks, chapter.name, chapter.highYield, chapter.deletedNote ?? null, subjectIndex * 1_000 + chapterIndex],
        );
        chapterIndex += 1;
      }
    }
  }
  console.info(`Catalog seeded with ${catalog.subjects.length} subject choices.`);
} finally {
  await pool.end();
}
