// Shared weekly votes, one per song per browser. GET reads the chart, POST adds or removes a vote.
const { CHANNEL } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const { chart } = require("./_chart.js");
const songs = new Set(CHANNEL.map(v => v.id));

// Beside the vote it notes whether the song was still outside the Top 10, and the moment each song got
// in. That is what the "I called it" badge is based on. One vote is counted at a time so both stay right.
async function vote(week, id, voter, on) {
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(820266)");
    const before = (await chart(week, client)).order.slice(0, 10);
    if (on) await client.query(`insert into nxtup.votes (week, song, voter, early) values ($1, $2, $3,
      $4 and not exists (select from nxtup.reached where week = $1 and song = $2)) on conflict do nothing`, [week, id, voter, !before.includes(id)]);
    else await client.query("delete from nxtup.votes where week = $1 and song = $2 and voter = $3", [week, id, voter]);
    const now = await chart(week, client);
    await client.query("insert into nxtup.reached (week, song) select $1, unnest($2::text[]) on conflict do nothing",
      [week, [...new Set([...before, ...now.order.slice(0, 10)])]]);
    await client.query("commit");
    return now;
  } catch (e) { await client.query("rollback").catch(() => {}); throw e; } finally { client.release(); }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Votes are not connected yet" });
  const week = name(weekStart());
  try {
    if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "Use GET or POST" });
    if (req.method === "GET") { await ready(); return res.status(200).json(await chart(week)); }
    let body; try { body = req.body; } catch {}
    const { id, voter, on } = body || {};
    if (!songs.has(id) || !/^[0-9a-f-]{36}$/.test(voter) || typeof on !== "boolean")
      return res.status(400).json({ error: "That vote is not valid" });
    await ready();
    res.status(200).json(await vote(week, id, scramble(voter), on));
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Votes are not working right now" });
  }
};
