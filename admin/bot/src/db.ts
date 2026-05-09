import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const dbPath = process.env.DB_PATH || path.resolve(__dirname, "..", "..", "moscvichka.db");
    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");

    db.exec(`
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

      CREATE TABLE IF NOT EXISTS bot_texts (
        key TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        grp TEXT NOT NULL DEFAULT '',
        text TEXT NOT NULL,
        image_url TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        image_url TEXT,
        event_date TEXT,
        max_participants INTEGER,
        price INTEGER,
        channel_message_id INTEGER,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL,
        published_at TEXT
      );

      CREATE TABLE IF NOT EXISTS event_registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        full_name TEXT,
        payment_status TEXT DEFAULT 'unpaid',
        payment_id TEXT,
        registered_at TEXT NOT NULL,
        UNIQUE(event_id, user_id)
      );
    `);
  }
  return db;
}
