// Shared weekly votes, one per song for each fan with a name and email. GET reads the chart, POST adds or removes a vote.
// Every POST also answers with the songs this fan has voted for, and one without a song only asks that.
const { CHANNEL } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const { chart } = require("./_chart.js");
const devices = require("./_devices.js");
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

// Someone who voted at both the old and the new address has two codes. This makes them one fan again:
// a vote both codes gave counts once, and only someone who holds both codes can ask for it.
async function join(was, fan) {
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(820266)");
    await client.query(`insert into nxtup.votes (week, song, voter, created_at, early) select week, song, $2, created_at, early
      from nxtup.votes where voter = $1 on conflict do nothing`, [was, fan]);
    await client.query("delete from nxtup.votes where voter = $1", [was]);
    await client.query(`insert into nxtup.spotlight_votes (week, voter, artist, created_at) select week, $2, artist, created_at
      from nxtup.spotlight_votes where voter = $1 on conflict do nothing`, [was, fan]);
    await client.query("delete from nxtup.spotlight_votes where voter = $1", [was]);
    await client.query("insert into nxtup.places select $2, show, song, sec, at from nxtup.places where voter = $1 on conflict do nothing", [was, fan]);
    await client.query("insert into nxtup.seen select $2, song, at from nxtup.seen where voter = $1 on conflict do nothing", [was, fan]);
    for (const t of ["places", "seen"]) await client.query(`delete from nxtup.${t} where voter = $1`, [was]);
    await client.query("insert into nxtup.fans (email, name, voter, agreed_at, confirmed_at, emails_at) select email, name, $2, agreed_at, confirmed_at, emails_at from nxtup.fans where voter = $1 on conflict do nothing", [was, fan]);
    await client.query("delete from nxtup.fans where voter = $1", [was]);
    await client.query("update nxtup.quiet set voter = $2 where voter = $1 and not exists (select from nxtup.quiet where voter = $2)", [was, fan]);
    await client.query("update nxtup.devices set voter = $2 where voter = $1", [was, fan]);
    await client.query("commit");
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
    const { id, voter, on, was, device, about } = body || {}, asking = id === undefined, code = /^[0-9a-f-]{36}$/;
    if (!code.test(voter) || was !== undefined && !code.test(was) || !asking && (!songs.has(id) || typeof on !== "boolean"))
      return res.status(400).json({ error: "That vote is not valid" });
    await ready();
    if (await devices.isOut(device)) return res.status(200).json({ out: true });
    const fan = scramble(voter);
    if (was && was !== voter) await join(scramble(was), fan);
    if (about) await devices.remember(fan, device, about);
    // No name and email, no vote. Any older votes from this browser wait until it has them.
    const { rows: [{ signed }] } = await db().query("select exists(select from nxtup.fans where voter = $1) as signed", [fan]);
    const now = asking || on && !signed ? await chart(week) : await vote(week, id, fan, on);
    const { rows } = await db().query("select song from nxtup.votes where week = $1 and voter = $2 order by created_at", [week, fan]);
    // Someone with a profile is signed in here, even if this browser has no note of it. It then joins their list of devices.
    const { rows: [{ known }] } = await db().query("select exists(select from nxtup.profiles where voter = $1) or exists(select from nxtup.fans where voter = $1) as known", [fan]);
    // The version tells a tab that was left open when there is a newer site.
    res.status(200).json({ ...now, mine: signed ? rows.map(r => r.song) : [], waiting: signed ? 0 : rows.length, signed, known, version: process.env.VERCEL_GIT_COMMIT_SHA || "" });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Votes are not working right now" });
  }
};
