type Level = "info" | "warn" | "error";
function redact(v: unknown): unknown {
  if (typeof v === "string") {
    if (v.length > 200 && /^[A-Za-z0-9+/=]{200,}$/.test(v)) return "[REDACTED]";
    return v;
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(o)) {
      if (/token|secret|password|checksum|signature|authorization/i.test(k)) out[k] = "[REDACTED]";
      else out[k] = redact(val);
    }
    return out;
  }
  return v;
}
function log(level: Level, msg: string, extra?: Record<string, unknown>) {
  const payload = { level, msg, time: new Date().toISOString(), ...(extra ? { extra: redact(extra) } as Record<string, unknown> : {}) };
  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
  // Sentry optional: if SENTRY_DSN set, forward via @sentry/nextjs else no-op
  if (level === "error" && process.env.SENTRY_DSN) {
    try { const Sentry = require("@sentry/nextjs"); Sentry.captureMessage(msg, { level: "error", extra: extra as Record<string, unknown> }); } catch {}
  }
}
export const logger = {
  info: (msg: string, extra?: Record<string, unknown>) => log("info", msg, extra),
  warn: (msg: string, extra?: Record<string, unknown>) => log("warn", msg, extra),
  error: (msg: string, extra?: Record<string, unknown>) => log("error", msg, extra),
};
