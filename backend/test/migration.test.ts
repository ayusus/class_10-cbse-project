import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { catalog } from "../src/catalog.js";

describe("PostgreSQL schema migration", () => {
  it("creates the schema and preserves separate Science and SST chapter ownership", async () => {
    const database = new PGlite();
    try {
      const migration = await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8");
      await database.exec(migration);
      for (const subject of catalog.subjects) {
        await database.query(
          "INSERT INTO subjects(id,name,code,theory_marks,internal_marks,is_compulsory) VALUES($1,$2,$3,$4,$5,$6)",
          [subject.id, subject.name, subject.code, subject.theoryMarks, subject.internalMarks, catalog.compulsory.includes(subject.id)],
        );
        for (const unit of subject.units) {
          for (const chapter of unit.chapters) {
            await database.query(
              "INSERT INTO chapters(id,subject_id,unit_name,unit_marks,name,high_yield,deleted_note) VALUES($1,$2,$3,$4,$5,$6,$7)",
              [chapter.id, subject.id, unit.unit, unit.marks, chapter.name, chapter.highYield, chapter.deletedNote ?? null],
            );
          }
        }
      }
      const science = await database.query<{ subject_id: string }>("SELECT subject_id FROM chapters WHERE id='s-1'");
      const sst = await database.query<{ subject_id: string }>("SELECT subject_id FROM chapters WHERE id='h-1'");
      expect(science.rows[0]?.subject_id).toBe("science");
      expect(sst.rows[0]?.subject_id).toBe("sst");
      await database.query(
        "INSERT INTO users(id,email,password_hash) VALUES($1,$2,$3)",
        ["8a73d88b-8733-4f4d-8b2f-c15fa87d8ce4","migration-test@example.invalid","test-only"],
      );
      await expect(database.query(
        "INSERT INTO tasks(id,user_id,title,subject_id,chapter_id,task_type,due_date,duration_minutes) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        ["8a73d88b-8733-4f4d-8b2f-c15fa87d8ce3","8a73d88b-8733-4f4d-8b2f-c15fa87d8ce4","Invalid link","science","h-1","Revision","2026-01-01",30],
      )).rejects.toBeDefined();
    } finally {
      await database.close();
    }
  }, 15_000);
});
