/**
 * Light abuse checks for the public form endpoints (/api/see-your-team,
 * /api/demo), with no extra dependency:
 *
 * - a honeypot field (`hp`) that people never see and form-filling bots fill;
 * - another site's page posting to us (a present Origin that isn't ours);
 * - a per-IP rate limit, and a per-recipient one for routes that email the
 *   visitor, so the endpoint can't be used to mail strangers in bulk.
 *
 * The counters live in memory, per server instance. On Vercel's Fluid Compute
 * an instance serves many requests, so this stops a script hammering the
 * endpoint; it isn't a hard global limit. For that, add a Vercel Firewall rate
 * limit rule on the path.
 */

type Hits = { count: number; resetAt: number };
const buckets = new Map<string, Hits>();
const MAX_KEYS = 5_000;

/** True while `key` has been seen fewer than `limit` times in the current window. */
function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const hit = buckets.get(key);
  if (!hit || hit.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      if (buckets.size >= MAX_KEYS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  hit.count += 1;
  return hit.count <= limit;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip") || "unknown").trim();
}

export type GuardResult =
  | { ok: true }
  /** `silent`: pretend it worked (a bot filled the honeypot), so it learns nothing. */
  | { ok: false; status: number; error: string; silent?: boolean };

export function guardForm(
  req: Request,
  body: { hp?: unknown },
  opts: { route: string; perIp: number; recipient?: string; perRecipient?: number },
): GuardResult {
  if (typeof body?.hp === "string" && body.hp.trim() !== "") {
    return { ok: false, status: 200, error: "", silent: true };
  }

  const origin = req.headers.get("origin");
  if (origin) {
    let same = false;
    try {
      const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || new URL(req.url).host;
      same = new URL(origin).host === host;
    } catch {
      same = false;
    }
    if (!same) return { ok: false, status: 403, error: "Not allowed." };
  }

  const TEN_MIN = 10 * 60_000;
  if (!allow(`${opts.route}:ip:${clientIp(req)}`, opts.perIp, TEN_MIN)) {
    return { ok: false, status: 429, error: "Too many requests. Please try again in a few minutes." };
  }
  if (opts.recipient && opts.perRecipient && !allow(`${opts.route}:to:${opts.recipient.toLowerCase()}`, opts.perRecipient, 60 * 60_000)) {
    return { ok: false, status: 429, error: "We’ve already sent this to that address. Check your inbox, or try again later." };
  }
  return { ok: true };
}
