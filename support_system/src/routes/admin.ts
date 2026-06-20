import { Router } from "express";
import { db } from "../db";
import { requireAdmin, requireAuth } from "../auth_middleware";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/tickets", (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const allowed = ["open", "in_progress", "closed"];
    let rows: any[];
    if (status && allowed.includes(status)) {
      rows = db
        .query(
          `SELECT t.*, u.username
           FROM tickets t JOIN users u ON u.id = t.user_id
           WHERE t.status = ?
           ORDER BY t.updated_at DESC`,
        )
        .all(status);
    } else {
      rows = db
        .query(
          `SELECT t.*, u.username
           FROM tickets t JOIN users u ON u.id = t.user_id
           ORDER BY t.updated_at DESC`,
        )
        .all();
    }
    res.json({ tickets: rows });
  } catch (err) {
    next(err);
  }
});

router.get("/tickets/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const ticket = db
      .query(
        `SELECT t.*, u.username
         FROM tickets t JOIN users u ON u.id = t.user_id
         WHERE t.id = ?`,
      )
      .get(id) as any;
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

router.patch("/tickets/:id/status", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    const allowed = ["open", "in_progress", "closed"];
    if (!allowed.includes(status))
      return res
        .status(400)
        .json({ error: `status must be one of: ${allowed.join(", ")}` });

    const info = db.run(
      `UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`,
      [status, id],
    );
    if (info.changes === 0)
      return res.status(404).json({ error: "Ticket not found" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/tickets/:id/replies", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { body } = req.body || {};
    if (!body || !body.trim())
      return res.status(400).json({ error: "body is required" });

    const ticket = db
      .query("SELECT * FROM tickets WHERE id = ?")
      .get(id) as any;
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const reply = db.transaction(() => {
      db.run(
        `INSERT INTO ticket_messages (ticket_id, author_id, body) VALUES (?, ?, ?)`,
        [id, req.user!.userId, body.trim()],
      );

      const nextStatus =
        ticket.status === "open" ? "in_progress" : ticket.status;

      db.run(
        `UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`,
        [nextStatus, id],
      );
    });
    reply();
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
