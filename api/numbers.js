// The visit totals, week by week, for whoever has the private link. The key itself is never in the code:
// this is only its fingerprint, and a long random key can't be worked out from that.
// To change the key, make a new long random one and put its sha256 here.
const { createHash } = require("crypto");
const { db, ready } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const KEY = "049d9df1c6639ef5faad21ad7c7cb5944a4288f8a2a91a00b177b06ea812d50d";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const given = String(req.headers.authorization || "").replace(/^Bearer /, "");
  if (createHash("sha256").update(given).digest("hex") !== KEY) return res.status(401).json({ error: "Not allowed" });
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Not connected yet" });
  try {
    await ready();
    const { rows } = await db().query(`select to_char(date_trunc('week', day), 'YYYY-MM-DD') as week,
      sum(visits)::int as visits, sum(fans)::int as fans, sum(new)::int as new, sum(back)::int as back
      from nxtup.visits group by 1 order by 1 desc limit 26`);
    res.status(200).json({ now: name(weekStart()), weeks: rows });
  } catch (e) {
    console.error("Numbers failed:", e.code || e.name);
    res.status(502).json({ error: "The numbers did not load" });
  }
};
