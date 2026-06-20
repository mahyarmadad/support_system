import type { Request, Response, NextFunction } from "express";
import { verifyToken, type JwtPayload } from "./auth";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

const COOKIE_NAME = "token";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Authentication required" });

  const payload = await verifyToken(token);
  if (!payload) {
    res.clearCookie(COOKIE_NAME);
    return res.status(401).json({ error: "Invalid or expired session" });
  }
  req.user = payload;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user)
    return res.status(401).json({ error: "Authentication required" });
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Admin access required" });

  next();
}

export { COOKIE_NAME };
