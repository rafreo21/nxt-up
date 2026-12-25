// The weekly Spotlight. GET says whose week it is and who fans can pick from. POST picks one of the three.
// The first visit of a new week, or the morning job, turns last week's result into this week's artist.
const { ARTISTS } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const POOL = ARTISTS.map(a => a.key);

// Three names for the ballot: never this week's artist, new faces first, and last week's runners-up
// ahead of names nobody has seen yet. Only when the new faces run out do past artists come back.
function ballot(artist, runnersUp, lastSeen) {
  const rank = k => [lastSeen[k] || "", runnersUp.includes(k) ? 0 : 1, POOL.indexOf(k)];
  return POOL.filter(k => k !== artist).sort((a, b) => {
    const x = rank(a), y = rank(b);
    return x[0].localeCompare(y[0]) || x[1] - y[1] || x[2] - y[2];
  }).slice(0, 3);
}

async function thisWeek(week = name(weekStart())) {
  await ready();
  const find = q => q.query("select artist, choices from nxtup.spotlights where week = $1", [week]);
  const { rows: [row] } = await find(db());
  if (row) return { week, ...row };
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(820265)"); // only one visitor turns the page
    const { rows: [again] } = await find(client);
    if (again) { await client.query("commit"); return { week, ...again }; }
    const { rows: past } = await client.query("select week::text, artist, choices from nxtup.spotlights where week < $1 order by week", [week]);
    const last = past.at(-1), lastSeen = Object.fromEntries(past.map(p => [p.artist, p.week]));
    let artist = POOL[0], runnersUp = [];
    if (last) {
      const { rows } = await client.query("select artist, count(*)::int as n from nxtup.spotlight_votes where week = $1 group by 1", [last.week]);
      const votes = Object.fromEntries(rows.map(r => [r.artist, r.n]));
      // Most votes wins. A tie, or a week with no votes, goes to whoever was listed first.
      const order = last.choices.filter(k => POOL.includes(k)).sort((a, b) => (votes[b] || 0) - (votes[a] || 0));
      artist = order[0] || ballot(last.artist, [], lastSeen)[0] || POOL[0];
      runnersUp = order.slice(1);
    }
    lastSeen[artist] = week;
    const choices = ballot(artist, runnersUp, lastSeen);
    await client.query("insert into nxtup.spotlights (week, artist, choices) values ($1, $2, $3)", [week, artist, choices]);
    await client.query("commit");
    return { week, artist, choices };
  } catch (e) { await client.query("rollback").catch(() => {}); throw e; } finally { client.release(); }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Voting is not connected yet" });
  try {
    if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "Use GET or POST" });
    const now = await thisWeek();
    if (req.method === "POST") {
      let body; try { body = req.body; } catch {}
      const { artist, voter } = body || {};
      if (!now.choices.includes(artist) || !/^[0-9a-f-]{36}$/.test(voter)) return res.status(400).json({ error: "That vote is not valid" });
      // One pick per browser each week. Picking someone else moves it.
      await db().query(`insert into nxtup.spotlight_votes (week, voter, artist) values ($1, $2, $3)
        on conflict (week, voter) do update set artist = excluded.artist, created_at = now()`, [now.week, scramble(voter), artist]);
    }
    const { rows } = await db().query("select artist, count(*)::int as n from nxtup.spotlight_votes where week = $1 group by 1", [now.week]);
    res.status(200).json({ ...now, counts: Object.fromEntries(rows.map(r => [r.artist, r.n])) });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Voting is not working right now" });
  }
};
module.exports.thisWeek = thisWeek;
