// The weekly Spotlight. GET says whose week it is and who fans can pick from. POST picks one of the three.
// The first visit of a new week, or the morning job, turns last week's result into this week's artist.
const { ARTISTS } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const POOL = ARTISTS.map(a => a.key);

// Three names for the ballot: never this week's artist, new faces first, and last week's runners-up
// ahead of names nobody has seen yet. Only when the new faces run out do past artists come back.
function ballot(artist, runnersUp, lastSeen, bare = []) {
  const rank = k => [lastSeen[k] || "", runnersUp.includes(k) ? 0 : 1, POOL.indexOf(k)];
  return POOL.filter(k => k !== artist && !bare.includes(k)).sort((a, b) => {
    const x = rank(a), y = rank(b);
    return x[0].localeCompare(y[0]) || x[1] - y[1] || x[2] - y[2];
  }).slice(0, 3);
}

// Raf's rule: no picture, no place in the vote. Lists the artists Spotify has no picture for.
// If it has none for anybody, the trouble is Spotify's, so nobody is left out.
async function withoutPicture() {
  const has = await Promise.all(ARTISTS.map(async a => {
    for (let go = 0; go < 3; go++) try {
      const res = await fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent(a.links.spotify), { signal: AbortSignal.timeout(2500) });
      if (res.ok && (await res.json()).thumbnail_url) return true;
    } catch {}
    return false;
  }));
  return has.some(Boolean) ? POOL.filter((k, i) => !has[i]) : [];
}

// The morning job checks this week's names again and swaps out any whose picture has gone.
async function checkPictures() {
  const now = await thisWeek(), bare = await withoutPicture();
  if (!now.choices.some(k => bare.includes(k))) return [];
  const { rows: past } = await db().query("select week::text, artist from nxtup.spotlights order by week");
  const keep = now.choices.filter(k => !bare.includes(k));
  const spare = ballot(now.artist, [], Object.fromEntries(past.map(p => [p.artist, p.week])), [...bare, ...keep]);
  const choices = [...keep, ...spare].slice(0, 3);
  await db().query("update nxtup.spotlights set choices = $2 where week = $1", [now.week, choices]);
  return now.choices.filter(k => !choices.includes(k));
}

async function thisWeek(week = name(weekStart())) {
  await ready();
  const find = q => q.query("select artist, choices from nxtup.spotlights where week = $1", [week]);
  const { rows: [row] } = await find(db());
  if (row) return { week, ...row };
  const bare = await withoutPicture();
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(820265)"); // only one visitor turns the page
    const { rows: [again] } = await find(client);
    if (again) { await client.query("commit"); return { week, ...again }; }
    const { rows: past } = await client.query("select week::text, artist, choices from nxtup.spotlights where week < $1 order by week", [week]);
    const last = past.at(-1), lastSeen = Object.fromEntries(past.map(p => [p.artist, p.week]));
    let artist = POOL.find(k => !bare.includes(k)), runnersUp = [];
    if (last) {
      const { rows } = await client.query("select artist, count(*)::int as n from nxtup.picked where week = $1 group by 1", [last.week]);
      const votes = Object.fromEntries(rows.map(r => [r.artist, r.n]));
      // Most votes wins. A tie, or a week with no votes, goes to whoever was listed first.
      const order = last.choices.filter(k => POOL.includes(k) && !bare.includes(k)).sort((a, b) => (votes[b] || 0) - (votes[a] || 0));
      artist = order[0] || ballot(last.artist, [], lastSeen, bare)[0] || POOL[0];
      runnersUp = order.slice(1);
    }
    lastSeen[artist] = week;
    const choices = ballot(artist, runnersUp, lastSeen, bare);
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
      if (!(await db().query("select 1 from nxtup.fans where voter = $1", [scramble(voter)])).rows.length) return res.status(403).json({ error: "Add your name and email first", signed: false });
      // One pick per browser each week. Picking someone else moves it.
      await db().query(`insert into nxtup.spotlight_votes (week, voter, artist) values ($1, $2, $3)
        on conflict (week, voter) do update set artist = excluded.artist, created_at = now()`, [now.week, scramble(voter), artist]);
    }
    const { rows } = await db().query("select artist, count(*)::int as n from nxtup.picked where week = $1 group by 1", [now.week]);
    res.status(200).json({ ...now, counts: Object.fromEntries(rows.map(r => [r.artist, r.n])) });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Voting is not working right now" });
  }
};
module.exports.checkPictures = checkPictures;
module.exports.thisWeek = thisWeek;
