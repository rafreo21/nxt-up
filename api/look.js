// Temporary, and read only: when the two votes for one song came in, and how many other songs each
// browser voted for. Raf asked for this check on 26 December 2026. It never shows a browser's code.
const { createHash } = require("crypto");
const { db, ready } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const KEY = "f3103410d9c5e2f7ac78ac5c492ed9b55c7ccfa5cbc7b5532dca5c9eb9dbbde3", SONG = "4u5QGca30BM";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const given = String(req.headers.authorization || "").replace(/^Bearer /, "");
  if (createHash("sha256").update(given).digest("hex") !== KEY) return res.status(401).json({ error: "Not allowed" });
  try {
    await ready();
    const { rows } = await db().query(`select v.created_at as at, (select count(*)::int from nxtup.votes o
      where o.voter = v.voter and o.week = v.week) as songs, (select max(created_at) from nxtup.votes o where o.voter = v.voter) as latest
      from nxtup.votes v where v.week = $1 and v.song = $2 order by 1`, [name(weekStart()), SONG]);
    res.status(200).json(rows);
  } catch (e) { res.status(502).json({ error: "Did not load" }); }
};
