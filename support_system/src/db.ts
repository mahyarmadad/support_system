import { Database } from "bun:sqlite";
import path from "node:path";

const DB_PATH = path.join(import.meta.dir, "tickets.db");
export const db = new Database(DB_PATH, { create: true, strict: true });

db.prepare("PRAGMA journal_mode = WAL;").run();
db.prepare("PRAGMA foreign_keys = ON;").run();

export function initDb() {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS users (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      username    TEXT    NOT NULL UNIQUE,
      password    TEXT    NOT NULL,
      role        TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      subject     TEXT    NOT NULL,
      message     TEXT    NOT NULL,
      status      TEXT    NOT NULL DEFAULT 'open'
                      CHECK (status IN ('open','in_progress','closed')),
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ticket_messages (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id   INTEGER NOT NULL,
      author_id   INTEGER NOT NULL,
      body        TEXT    NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `,
  );

  db.prepare(
    `CREATE INDEX IF NOT EXISTS idx_tickets_user   ON tickets(user_id);`,
  ).run();
  db.prepare(
    `CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);`,
  ).run();
  db.prepare(
    `CREATE INDEX IF NOT EXISTS idx_msgs_ticket    ON ticket_messages(ticket_id);`,
  ).run();
}
