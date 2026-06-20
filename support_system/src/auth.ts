import * as jose from "jose";
import Bun from "bun";

const JWT_SECRET = process.env.JWT_SECRET ?? "secret";
const JWT_EXPIRES = process.env.JWT_EXPIRES ?? "7d";

const secret = new TextEncoder().encode(JWT_SECRET);

export interface JwtPayload {
  userId: number;
  username: string;
  role: "user" | "admin";
}

export async function signToken(payload: JwtPayload): Promise<string> {
  return new jose.SignJWT(payload as unknown as jose.JWTPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jose.jwtVerify(token, secret);
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return Bun.password.hash(plain, {
    algorithm: "bcrypt",
    cost: 10,
  });
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return Bun.password.verify(plain, hash);
}
