// Carrying on where a fan stopped, on every device they are signed in on. Keeps the last song and moment in
// each show, and which songs they have played, so Nonstop goes through them all before one comes round again.
// Only someone who holds the profile code gets it back. It has nothing to do with the watch totals.
const { CHANNEL } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const devices = require("./_devices.js");
const songs = new Set(CHANNEL.map(v => v.id)), SHOWS = ["channel", "three", "countdown", "spotlight"];
const YEAR = 366 * 86400;
const whole = (n, most) => Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Not connected yet" });
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  let body; try { body = req.body; } catch {}
  if (!/^[0-9a-f-]{36}$/.test(body?.voter)) return res.status(400).json({ error: "Reload the page and try again" });
  try {
    await ready();
    if (await devices.isOut(body.device)) return res.status(200).json({ out: true });
    const fan = scramble(body.voter);
    if (body.about) await devices.remember(fan, body.device, body.about);
    // Times come as "seconds ago", so it does not matter if a device's clock is wrong.
    const places = SHOWS.filter(k => body.places && Object.hasOwn(body.places, k)).map(show => ({ show, ...body.places[show] })).filter(p => p.id === undefined || songs.has(p.id));
    if (places.length) await db().query(`insert into nxtup.places (voter, show, song, sec, at)
      select $1, show, song, sec, now() - ago * interval '1 second' from unnest($2::text[], $3::text[], $4::int[], $5::int[]) as x(show, song, sec, ago)
      on conflict (voter, show) do update set song = excluded.song, sec = excluded.sec, at = excluded.at where excluded.at >= nxtup.places.at`,
      [fan, places.map(p => p.show), places.map(p => p.id || null), places.map(p => whole(p.t, 36000)), places.map(p => whole(p.ago, YEAR))]);
    // In the order they were played, the newest last.
    const seen = [...new Set((Array.isArray(body.seen) ? body.seen : []).slice(-300))].filter(id => songs.has(id));
    if (seen.length) await db().query(`insert into nxtup.seen (voter, song, at)
      select $1, song, now() - (cardinality($2::text[]) - n) * interval '1 millisecond' from unnest($2::text[]) with ordinality as x(song, n)
      on conflict (voter, song) do update set at = excluded.at`, [fan, seen]);
    const { rows } = await db().query("select show, song as id, sec as t, greatest(0, extract(epoch from now() - at))::int as ago from nxtup.places where voter = $1", [fan]);
    const { rows: played } = await db().query("select song from nxtup.seen where voter = $1 order by at", [fan]);
    res.status(200).json({ places: rows, seen: played.map(r => r.song) });
  } catch (e) {
    console.error("Place failed:", e.code || e.name, e.message);
    res.status(502).json({ error: "That did not work" });
  }
};
