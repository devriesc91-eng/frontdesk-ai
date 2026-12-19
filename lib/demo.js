// A signed pass for the "try it on your website" demo, so the chat endpoint only
// answers for an assistant this server built itself, for two hours.
import crypto from "node:crypto";

function key() {
  return crypto.createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY || "keptdesk-local")
    .update("keptdesk-demo-v1").digest();
}

export function signDemo(obj) {
  const body = Buffer.from(JSON.stringify({ ...obj, exp: Date.now() + 2 * 3600e3 })).toString("base64url");
  const sig = crypto.createHmac("sha256", key()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readDemo(token) {
  if (typeof token !== "string" || token.length > 40000) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = crypto.createHmac("sha256", key()).update(body).digest("base64url");
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const o = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return o.exp && o.exp > Date.now() ? o : null;
  } catch { return null; }
}
