// Fans who want emails. POST { name, email, yes, voter } keeps their details. POST { remove, voter } or
// { stop } deletes them. It never says whether an address is already here, and never gives details back.
const { createHash } = require("crypto");
const { db, ready, scramble } = require("./_db.js");
const { redis } = require("./_redis.js");
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}'\u2019. -]{0,39}$/u, EMAIL = /^[^\s@<>"(),:;\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const CODE = /^[0-9a-f-]{36}$/;

// At most 20 tries an hour from one connection. The scrambled address is forgotten after that hour.
async function tooMany(req) {
  if (!process.env.KV_REST_API_URL) return false;
  const from = String(req.headers["x-real-ip"] || "unknown");
  const key = "nxtup:tries:" + createHash("sha256").update(process.env.KV_REST_API_TOKEN + from).digest("hex").slice(0, 32);
  const [, n] = await redis([["SET", key, "0", "NX", "EX", "3600"], ["INCR", key]]);
  return n > 20;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Sign-up is not connected yet" });
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
    let body; try { body = req.body; } catch {}
    const { name, email, yes, voter, remove, stop } = body || {};
    if (await tooMany(req)) return res.status(429).json({ error: "Too many tries. Wait an hour." });
    await ready();
    if (CODE.test(stop)) {
      await db().query("delete from nxtup.fans where stop::text = $1", [stop]);
      return res.status(200).json({ ok: true });
    }
    if (!CODE.test(voter)) return res.status(400).json({ error: "Reload the page and try again." });
    if (remove === true) {
      await db().query("delete from nxtup.fans where voter = $1", [scramble(voter)]);
      return res.status(200).json({ ok: true });
    }
    const who = typeof name === "string" ? name.trim() : "", to = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!NAME.test(who)) return res.status(400).json({ error: "Use letters only for your first name.", field: "name" });
    if (to.length > 254 || !EMAIL.test(to)) return res.status(400).json({ error: "Check your email address.", field: "email" });
    if (yes !== true) return res.status(400).json({ error: "Tick the box if you want the emails.", field: "yes" });
    // Once an address is confirmed, only the browser that signed up can change the name on it.
    await db().query(`insert into nxtup.fans (email, name, voter) values ($1, $2, $3)
      on conflict (email) do update set name = excluded.name, voter = excluded.voter, agreed_at = now()
      where nxtup.fans.confirmed_at is null or nxtup.fans.voter = excluded.voter`, [to, who, scramble(voter)]);
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Sign-up failed:", e.code || e.name); // never the details
    res.status(502).json({ error: "That did not go through. Try again." });
  }
};
