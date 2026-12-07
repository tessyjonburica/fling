import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const newHostSecret = () => randomBytes(24).toString("base64url");

export const hashHostSecret = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");

export function hostSecretMatches(secret: string, hash: string): boolean {
  const a = Buffer.from(hashHostSecret(secret), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
