// Runs every morning. Saves a copy of every table outside the main database and keeps 30 days of them.
// The free database plan has no backups and goes to sleep after a quiet week. This covers both.
const { gzipSync, gunzipSync } = require("zlib");
const { db, ready, dump } = require("./_db.js");
const { redis } = require("./_redis.js");
const { tidy } = require("./_devices.js");
const { checkPictures } = require("./spotlight.js");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "Not allowed" });
  try {
    const step = await ready();
    const swapped = await checkPictures(); // on a Monday this also brings in the artist fans chose
    // Links nobody took go after two weeks, finished battles after two months, and empty group chats after a day.
    await db().query("delete from nxtup.battles where created_at < now() - (case when b is null then interval '14 days' else interval '60 days' end)");
    await db().query(`delete from nxtup.crews c where kind = 'chat' and created_at < now() - interval '1 day'
      and not exists (select from nxtup.members where crew = c.id)`);
    await tidy();
    await db().query("delete from nxtup.admin_open where until < now()");
    // What someone played goes once they have been away for a year.
    await db().query("delete from nxtup.seen where voter in (select voter from nxtup.seen group by voter having max(at) < now() - interval '1 year')");
    await db().query("delete from nxtup.places where at < now() - interval '1 year'");
    const region = (process.env.POSTGRES_URL.match(/\b[a-z]{2}-[a-z]+-\d\b/) || ["unknown"])[0];
    // Anyone can open this address, so it saves at most once every five minutes and never shows what is inside.
    const [fresh] = await redis([["SET", "nxtup:backup:pause", "1", "NX", "EX", "300"]]);
    if (!fresh) return res.status(200).json({ region, step, swapped, saved: false, why: "Saved in the last five minutes" });
    try {
      const data = await dump(), key = "nxtup:backup:" + new Date().toISOString().slice(0, 10);
      const packed = gzipSync(JSON.stringify(data)).toString("base64");
      const [, back] = await redis([["SET", key, packed, "EX", String(30 * 86400)], ["GET", key]]);
      const same = JSON.stringify(JSON.parse(gunzipSync(Buffer.from(back, "base64")))) === JSON.stringify(data);
      if (!same) throw new Error("The backup did not read back the same");
      res.status(200).json({ region, step, swapped, saved: true, tables: Object.keys(data).length });
    } catch (e) { await redis([["DEL", "nxtup:backup:pause"]]).catch(() => {}); throw e; }
  } catch (e) {
    console.error("Backup failed:", e.message);
    res.status(502).json({ error: "The backup did not work" });
  }
};
