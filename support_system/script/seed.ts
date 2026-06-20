import { initDb, db } from "../src/db";
import { hashPassword } from "../src/auth";

initDb();

async function seed() {
  const accounts = [
    { username: "admin", password: "admin123", role: "admin" },
    { username: "alice", password: "alice123", role: "user" },
    { username: "bob", password: "bob12345", role: "user" },
  ];

  for (const a of accounts) {
    const existing = db
      .query("SELECT id FROM users WHERE username = ?")
      .get(a.username);
    if (existing) {
      console.log(`✓ user "${a.username}" already exists — skipping`);
      continue;
    }
    const hash = await hashPassword(a.password);
    db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", [
      a.username,
      hash,
      a.role,
    ]);
    console.log(`+ created ${a.role} "${a.username}" / ${a.password}`);
  }

  const alice = db
    .query("SELECT id FROM users WHERE username = 'alice'")
    .get() as any;
  if (alice) {
    const existing = db
      .query("SELECT id FROM tickets WHERE user_id = ?")
      .get(alice.id);
    if (!existing) {
      const t = db.run(
        `INSERT INTO tickets (user_id, subject, message, status)
         VALUES (?, 'Cannot login to dashboard', 'I keep getting a 401 when trying to open the dashboard page. Please help!', 'open')`,
        [alice.id],
      );
      db.run(
        `INSERT INTO ticket_messages (ticket_id, author_id, body) VALUES (?, ?, ?)`,
        [
          t.lastInsertRowid,
          alice.id,
          "I keep getting a 401 when trying to open the dashboard page. Please help!",
        ],
      );
      console.log("+ created sample ticket for alice");
    }
  }

  console.log("\nDone.");
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
