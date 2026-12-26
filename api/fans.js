// A name and email, needed to vote. POST { name, email, yes, voter } keeps them, and `yes` is for emails too. POST { remove, voter } or
// { stop } deletes them. It never says whether an address is already here, and never gives details back.
const { db, ready, scramble } = require("./_db.js");
const tooMany = require("./_limit.js");
const wrong = require("./_address.js");
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}'\u2019. -]{0,39}$/u, EMAIL = /^[^\s@<>"(),:;\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const CODE = /^[0-9a-f-]{36}$/;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Sign-up is not connected yet" });
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
    let body; try { body = req.body; } catch {}
    const { name, email, yes, voter, remove, stop } = body || {};
    if (await tooMany(req, "fans", 20)) return res.status(429).json({ error: "Too many tries. Wait an hour." });
    await ready();
    if (CODE.test(stop)) {
      await db().query("delete from nxtup.fans where email = (select email from nxtup.fans where stop::text = $1)", [stop]);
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
    const no = await wrong(to);
    if (no) return res.status(400).json({ error: no, field: "email" });
    // A home or an office can share one connection, so this only stops someone making up address after address.
    const { rows: [{ here }] } = await db().query("select exists(select from nxtup.fans where nxtup.inbox(email) = nxtup.inbox($1)) as here", [to]);
    if (!here && await tooMany(req, "new", 10)) return res.status(429).json({ error: "Too many new people from this connection. Wait an hour, or use mobile data." });
    // `yes` is only about emails, and a free choice. The name and email are what let someone vote.
    // The same address on another browser adds that browser. It counts as the same fan, and nobody is told it was here.
    const me = scramble(voter);
    await db().query("delete from nxtup.fans where voter = $1 and email <> $2", [me, to]);
    await db().query(`insert into nxtup.fans (email, name, voter, emails_at) values ($1, $2, $3, case when $4 then now() end)
      on conflict (email, voter) do update set name = excluded.name, emails_at = case when $4 then coalesce(nxtup.fans.emails_at, now()) end`, [to, who, me, yes === true]);
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Sign-up failed:", e.code || e.name); // never the details
    res.status(502).json({ error: "That did not go through. Try again." });
  }
};
