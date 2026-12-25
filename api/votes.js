// Shared weekly votes, one per song per browser. GET reads the chart, POST adds or removes a vote.
global.window = {};
global.location = { hostname: "" };
require("../videos.js");
const { db, ready, scramble } = require("./_db.js");
const songs = new Set(global.window.CHANNEL.map(v => v.id));

const DAY = 864e5;
// The week starts on Monday in the UK. Its name is that Monday's date.
function weekStart(now = new Date()) {
  const uk = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
  const day = new Date(uk + "T00:00:00Z");
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY);
}
const name = date => date.toISOString().slice(0, 10);

async function chart(week, last) {
  const { rows } = await db().query(
    "select week::text, song, count(*)::int as n from nxtup.votes where week = any($1::date[]) group by 1, 2", [[week, last]]);
  const of = w => Object.fromEntries(rows.filter(r => r.week === w).map(r => [r.song, r.n]));
  return { week, counts: of(week), last: of(last) };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Votes are not connected yet" });
  const monday = weekStart(), week = name(monday), last = name(new Date(monday - 7 * DAY));
  try {
    if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "Use GET or POST" });
    if (req.method === "POST") {
      let body; try { body = req.body; } catch {}
      const { id, voter, on } = body || {};
      if (!songs.has(id) || !/^[0-9a-f-]{36}$/.test(voter) || typeof on !== "boolean")
        return res.status(400).json({ error: "That vote is not valid" });
      await ready();
      // The table allows one row per week, song and voter, so two taps at once can never count twice.
      await db().query(on ? "insert into nxtup.votes (week, song, voter) values ($1, $2, $3) on conflict do nothing"
        : "delete from nxtup.votes where week = $1 and song = $2 and voter = $3", [week, id, scramble(voter)]);
    } else await ready();
    res.status(200).json(await chart(week, last));
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Votes are not working right now" });
  }
};
module.exports.weekStart = weekStart;
