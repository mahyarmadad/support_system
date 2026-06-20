import { Router } from "express";
import { db } from "../db";
import { hashPassword, signToken, verifyPassword } from "../auth";
import { COOKIE_NAME, requireAuth } from "../auth_middleware";

const router = Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 1000 * 60 * 60 * 24 * 7,
};

router.post("/register", async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password)
      return res
        .status(400)
        .json({ error: "username and password are required" });

    if (username.length < 3)
      return res
        .status(400)
        .json({ error: "username must be at least 3 characters" });

    if (password.length < 6)
      return res
        .status(400)
        .json({ error: "password must be at least 6 characters" });

    const existing = db
      .query("SELECT id FROM users WHERE username = ?")
      .get(username);

    if (existing)
      return res.status(409).json({ error: "Username already taken" });

    const hash = await hashPassword(password);
    const info = db.run(
      "INSERT INTO users (username, password, role) VALUES (?, ?, 'user')",
      [username, hash],
    );

    const user = db
      .query("SELECT id, username, role FROM users WHERE id = ?")
      .get(info.lastInsertRowid) as any;

    const token = await signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });
    res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password)
      return res
        .status(400)
        .json({ error: "username and password are required" });

    const user = db
      .query(
        "SELECT id, username, password, role FROM users WHERE username = ?",
      )
      .get(username) as any;

    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await verifyPassword(password, user.password);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = await signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });
    res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);
    res.json({
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: "/" });
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  const u = db
    .query("SELECT id, username, role, created_at FROM users WHERE id = ?")
    .get(req.user!.userId) as any;
  if (!u) return res.status(404).json({ error: "User not found" });
  res.json({ user: u });
});

export default router;
