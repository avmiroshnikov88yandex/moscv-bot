import Database from "better-sqlite3";
import { drizzle, BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

let _db: BetterSQLite3Database<typeof schema> | null = null;

function getDb() {
  if (!_db) {
    let dbPath = path.resolve(process.cwd(), "..", "moscvichka.db");
    if (!fs.existsSync(dbPath)) {
      // Serverless fallback (Vercel) — use writable /tmp
      dbPath = "/tmp/moscvichka.db";
    }
    const sqlite = new Database(dbPath);
    sqlite.pragma("journal_mode = WAL");
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        username TEXT,
        full_name TEXT,
        phone TEXT,
        email TEXT,
        brand TEXT,
        instagram TEXT,
        about TEXT,
        status TEXT DEFAULT 'pending',
        created_at TEXT NOT NULL,
        reviewed_at TEXT,
        reviewed_by INTEGER
      );
      CREATE TABLE IF NOT EXISTS approved_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        full_name TEXT,
        phone TEXT,
        email TEXT,
        brand TEXT,
        instagram TEXT,
        about TEXT,
        approved_at TEXT NOT NULL,
        approved_by INTEGER,
        payment_status TEXT DEFAULT 'unpaid',
        payment_id TEXT,
        paid_at TEXT
      );
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        payment_id TEXT,
        amount TEXT,
        currency TEXT DEFAULT 'RUB',
        status TEXT DEFAULT 'pending',
        created_at TEXT NOT NULL,
        confirmed_at TEXT
      );
    `);
    _db = drizzle(sqlite, { schema });
  }
  return _db;
}

export const db = new Proxy({} as BetterSQLite3Database<typeof schema>, {
  get(_target, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
