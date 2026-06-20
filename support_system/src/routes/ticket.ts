import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../auth_middleware";

const router = Router();
router.use(requireAuth);

router.get("/", (req, res, next) => {
  try {
    const rows = db
      .query(
        `SELECT id, subject, status, created_at, updated_at
         FROM tickets
         WHERE user_id = ?
         ORDER BY updated_at DESC`,
      )
      .all(req.user!.userId);
    res.json({ tickets: rows });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const ticket = db
      .query("SELECT * FROM tickets WHERE id = ? AND user_id = ?")
      .get(id, req.user!.userId) as any;
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const messages = db
      .query(
        `SELECT m.id, m.body, m.created_at, m.author_id, u.username, u.role
         FROM ticket_messages m
         JOIN users u ON u.id = m.author_id
         WHERE m.ticket_id = ?
         ORDER BY m.created_at ASC`,
      )
      .all(id);

    res.json({ ticket, messages });
  } catch (err) {
    next(err);
  }
});

router.post("/", (req, res, next) => {
  try {
    const { subject, message } = req.body || {};
    if (!subject || !message)
      return res
        .status(400)
        .json({ error: "subject and message are required" });

    if (subject.length > 200)
      return res
        .status(400)
        .json({ error: "subject too long (max 200 chars)" });

    const insert = db.transaction(
      (userId: number, subj: string, msg: string) => {
        const t = db.run(
          `INSERT INTO tickets (user_id, subject, message, status)
         VALUES (?, ?, ?, 'open')`,
          [userId, subj, msg],
        );
        const ticketId = t.lastInsertRowid;
        db.run(
          `INSERT INTO ticket_messages (ticket_id, author_id, body)
         VALUES (?, ?, ?)`,
          [ticketId, userId, msg],
        );
        return ticketId;
      },
    );

    const ticketId = insert(req.user!.userId, subject.trim(), message.trim());
    const ticket = db.query("SELECT * FROM tickets WHERE id = ?").get(ticketId);
    res.status(201).json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/replies", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { body } = req.body || {};
    if (!body || !body.trim())
      return res.status(400).json({ error: "body is required" });

    const ticket = db
      .query("SELECT * FROM tickets WHERE id = ? AND user_id = ?")
      .get(id, req.user!.userId) as any;
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    if (ticket.status === "closed")
      return res.status(400).json({ error: "Cannot reply to a closed ticket" });

    db.run(
      `INSERT INTO ticket_messages (ticket_id, author_id, body) VALUES (?, ?, ?)`,
      [id, req.user!.userId, body.trim()],
    );
    db.run(`UPDATE tickets SET updated_at = datetime('now') WHERE id = ?`, [
      id,
    ]);

    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/close", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const info = db.run(
      `UPDATE tickets SET status = 'closed', updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
      [id, req.user!.userId],
    );
    if (info.changes === 0)
      return res.status(404).json({ error: "Ticket not found" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
