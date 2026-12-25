// Runs every morning. Saves a copy of every table outside the main database and keeps 30 days of them.
// The free database plan has no backups and goes to sleep after a quiet week. This covers both.
const { gzipSync, gunzipSync } = require("zlib");
const { ready, dump } = require("./_db.js");
const { redis } = require("./_redis.js");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "Not allowed" });
  try {
    const step = await ready();
    const region = (process.env.POSTGRES_URL.match(/\b[a-z]{2}-[a-z]+-\d\b/) || ["unknown"])[0];
    // Anyone can open this address, so it saves at most once an hour and never shows what is inside.
    const [fresh] = await redis([["SET", "nxtup:backup:lock", "1", "NX", "EX", "3600"]]);
    if (!fresh) return res.status(200).json({ region, step, saved: false, why: "Saved within the last hour" });
    try {
      const data = await dump(), key = "nxtup:backup:" + new Date().toISOString().slice(0, 10);
      const packed = gzipSync(JSON.stringify(data)).toString("base64");
      const [, back] = await redis([["SET", key, packed, "EX", String(30 * 86400)], ["GET", key]]);
      const same = JSON.stringify(JSON.parse(gunzipSync(Buffer.from(back, "base64")))) === JSON.stringify(data);
      if (!same) throw new Error("The backup did not read back the same");
      res.status(200).json({ region, step, saved: true, tables: Object.keys(data).length });
    } catch (e) { await redis([["DEL", "nxtup:backup:lock"]]).catch(() => {}); throw e; }
  } catch (e) {
    console.error("Backup failed:", e.message);
    res.status(502).json({ error: "The backup did not work" });
  }
};
