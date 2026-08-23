import crypto from "crypto";

function getKey(): Buffer {
  const secret = process.env.APP_SECRET;
  if (!secret) throw new Error("APP_SECRET is not set");
  if (secret.length < 32) console.warn("[crypto] APP_SECRET too short (<32) — use 32+ random chars");
  // APP_SECRET should be 32-byte hex (64 chars) or base64 or raw 32 chars; derive 32 bytes via SHA256 if not 32
  const buf = Buffer.from(secret, secret.match(/^[0-9a-f]{64}$/i) ? "hex" : "utf-8");
  if (buf.length === 32) return buf;
  // derive deterministic 32 bytes
  return crypto.createHash("sha256").update(secret).digest();
}

export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // layout: iv(12) | tag(16) | ciphertext
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decrypt(ciphertextB64: string): string {
  const key = getKey();
  const buf = Buffer.from(ciphertextB64, "base64");
  if (buf.length < 28) throw new Error("Invalid ciphertext");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString("utf8");
}
