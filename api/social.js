// Profiles, friend battles, crews and the "I called it" badge. Always POST { do, voter, ... }, so a fan's
// code never ends up in an address. Names and pictures only go to people who have a battle's or crew's link.
const { createHash, randomBytes, randomInt } = require("crypto");
const { CHANNEL, credited } = require("./_videos.js");
const { db, ready, scramble } = require("./_db.js");
const { DAY, weekStart, name } = require("./_week.js");
const { topTen } = require("./_chart.js");
const tooMany = require("./_limit.js");
const { redis } = require("./_redis.js");
const devices = require("./_devices.js");

const FIRST = /^[\p{L}\p{M}][\p{L}\p{M}'\u2019. -]{0,19}$/u;
const GROUP = /^[\p{L}\p{N}\p{Extended_Pictographic}][\p{L}\p{M}\p{N}\p{Extended_Pictographic}\u200d\ufe0f '\u2019&.,!?-]{0,29}$/u;
const songs = new Set(CHANNEL.map(v => v.id)), artists = new Set(CHANNEL.flatMap(credited));
const newId = () => randomBytes(9).toString("base64url");
const refuse = (error, status = 400) => { throw Object.assign(new Error(error), { status }); };
const one = async (sql, values) => (await db().query(sql, values)).rows[0];
const thisWeek = () => name(weekStart());

// ---- Profiles
async function person(voter) {
  const p = await one("select p.name, f.jpeg from nxtup.profiles p left join nxtup.photos f using (voter) where voter = $1", [voter]);
  return { name: p?.name || null, photo: p?.jpeg ? "data:image/jpeg;base64," + p.jpeg : null };
}
async function likes(voter) {
  const { rows } = await db().query("select song from nxtup.votes join nxtup.signed using (voter) where voter = $1 group by song order by max(created_at) desc limit 100", [voter]);
  return rows.map(r => r.song).filter(s => songs.has(s));
}
async function saveName(voter, given) {
  const first = typeof given === "string" ? given.trim() : "";
  if (!FIRST.test(first)) refuse("Use letters only for your first name, up to 20.");
  await db().query("insert into nxtup.profiles (voter, name) values ($1, $2) on conflict (voter) do update set name = excluded.name, updated_at = now()", [voter, first]);
}
async function savePhoto(voter, photo) {
  if (photo === null) return db().query("update nxtup.photos set jpeg = null where voter = $1", [voter]);
  if (await one("select 1 from nxtup.photos where voter = $1 and reported_at > now() - interval '30 days'", [voter])) refuse("A friend reported your last picture, so you can't add one for 30 days.", 403);
  const jpeg = typeof photo === "string" && photo.length < 60000 ? photo.replace("data:image/jpeg;base64,", "") : "";
  const bytes = /^[A-Za-z0-9+/]+=*$/.test(jpeg) ? Buffer.from(jpeg, "base64") : Buffer.alloc(0);
  if (bytes.length > 100 && bytes.readUInt16BE(0) === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9)
    return db().query("insert into nxtup.photos (voter, jpeg) values ($1, $2) on conflict (voter) do update set jpeg = excluded.jpeg", [voter, bytes.toString("base64")]);
  refuse("That picture did not work. Try another one.");
}

// ---- Battles. No. 1 is worth 10 points, down to 1 for No. 10.
async function battle(b, me) {
  const now = thisWeek(), mine = b.a === me;
  if (!mine && b.b !== me) return b.b ? { id: b.id, state: "taken" } : { id: b.id, state: "invite", friend: await person(b.a) };
  const other = mine ? b.b : b.a, top = b.week ? await topTen(b.week > now ? now : b.week) : [];
  const score = list => (list || []).map(id => { const at = top.indexOf(id) + 1; return { id, place: at || null, points: at ? 11 - at : 0 }; });
  return {
    id: b.id, state: !b.week ? "open" : b.week > now ? "soon" : b.week === now ? "on" : "over",
    songs: score(mine ? b.a_songs : b.b_songs),
    friend: other ? { ...await person(other), songs: score(mine ? b.b_songs : b.a_songs), likes: await likes(other) } : null
  };
}
const find = id => one("select id, week::text, a, a_songs, b, b_songs from nxtup.battles where id = $1", [String(id)]);
const three = list => Array.isArray(list) && new Set(list).size === 3 && list.length === 3 && list.every(s => songs.has(s)) ? list : refuse("Pick three songs.");

// ---- Crews. A vote for a song counts for a crew when its artist is on it. Only its members and people
// with its link can see it. `who` names a member without giving away their code.
const who = (voter, crew) => createHash("sha256").update(`${crew}:${voter}`).digest("hex").slice(0, 16);
async function crew(id, me) {
  const { rows } = await db().query(`select c.id, c.name, c.artist, v.song, count(distinct v.email)::int as n,
    (select count(*)::int from nxtup.members where crew = c.id) as fans
    from nxtup.crews c left join nxtup.members m on m.crew = c.id left join (select * from nxtup.votes join nxtup.signed using (voter)) v on v.voter = m.voter and v.week = $1
    where c.id = $2 group by c.id, v.song`, [thisWeek(), id]);
  if (!rows.length) return null;
  const { song, n, ...c } = rows[0];
  const votes = rows.reduce((sum, r) => { const v = CHANNEL.find(v => v.id === r.song); return v && credited(v).includes(c.artist) ? sum + r.n : sum; }, 0);
  const { rows: people } = await db().query(`select m.voter, m.shown, p.name, f.jpeg from nxtup.members m join nxtup.profiles p using (voter) left join nxtup.photos f using (voter)
    where m.crew = $1 and (m.shown or m.voter = $2) order by m.joined_at, m.voter limit 5`, [id, me]);
  return {
    ...c, votes,
    people: people.map(p => ({ who: who(p.voter, id), name: p.name, photo: p.jpeg ? "data:image/jpeg;base64," + p.jpeg : null, you: p.voter === me })),
    unseen: !!await one("select 1 from nxtup.members where voter = $1 and crew = $2 and shown is not true", [me, id]) // joined before crews showed names
  };
}
// Everyone in a crew has a first name, because the others see it.
async function join(voter, id, first) {
  if (first !== undefined || !(await person(voter)).name) await saveName(voter, first);
  await db().query(`insert into nxtup.members as m (voter, crew, shown) values ($1, $2, true) on conflict (voter)
    do update set crew = excluded.crew, shown = true, joined_at = case when m.crew = excluded.crew then m.joined_at else now() end`, [voter, id]);
}

// ---- Everything one fan sees
async function mine(me) {
  const { rows: battles } = await db().query(`select id, week::text, a, a_songs, b, b_songs from nxtup.battles
    where (a = $1 or b = $1) and created_at > now() - interval '21 days' order by created_at desc limit 5`, [me]);
  const { rows: called } = await db().query(`select v.song, v.created_at as voted, r.at as reached from nxtup.votes v join nxtup.signed using (voter)
    join nxtup.reached r using (week, song) where v.voter = $1 and v.early and r.at > v.created_at order by r.at desc limit 20`, [me]);
  const mine = await one("select crew from nxtup.members where voter = $1", [me]);
  return {
    ...await person(me), likes: await likes(me), battles: await Promise.all(battles.map(b => battle(b, me))),
    crew: mine ? await crew(mine.crew, me) : null, called: called.filter(c => songs.has(c.song))
  };
}

const JOBS = {
  me: () => ({}),
  async profile({ name, photo }, me) {
    if (name !== undefined) await saveName(me, name);
    if (photo !== undefined) {
      if (photo && !(await person(me)).name) refuse("Add your first name first.");
      await savePhoto(me, photo);
    }
  },
  async challenge({ name, songs }, me) {
    three(songs); await saveName(me, name);
    const { n } = await one("select count(*)::int as n from nxtup.battles where a = $1 and b is null", [me]);
    if (n >= 10) refuse("You have ten links nobody has opened yet. Send one of those first.");
    const id = newId();
    await db().query("insert into nxtup.battles (id, a, a_songs) values ($1, $2, $3)", [id, me, songs]);
    return { id };
  },
  async battle({ id }, me) { const b = await find(id); return { battle: b ? await battle(b, me) : { state: "gone" } }; },
  async take({ id, name: first, songs }, me) {
    three(songs); await saveName(me, first);
    // From Sunday it runs for the next full week. Otherwise it would be over within hours.
    const week = name(weekStart(new Date(Date.now() + DAY)));
    const { rowCount } = await db().query("update nxtup.battles set b = $2, b_songs = $3, week = $4 where id = $1 and b is null and a <> $2", [String(id), me, songs, week]);
    if (!rowCount) refuse("Someone else has already taken this battle.", 409);
    return { id };
  },
  async start({ name, artist, first }, me) {
    const called = typeof name === "string" ? name.trim() : "";
    if (!GROUP.test(called)) refuse("Use letters and numbers for the crew name, up to 30.");
    if (!artists.has(artist)) refuse("Choose an artist from the list.");
    if (first !== undefined || !(await person(me)).name) await saveName(me, first);
    const id = newId();
    await db().query("insert into nxtup.crews (id, kind, name, artist) values ($1, 'chat', $2, $3)", [id, called, artist]);
    await join(me, id);
  },
  async crew({ id }, me) { return { invite: await crew(String(id), me) }; },
  async join({ id, first }, me) {
    if (!await one("select id from nxtup.crews where id = $1", [String(id)])) refuse("That crew has gone.", 404);
    await join(me, String(id), first);
  },
  async leave(_, me) { await db().query("delete from nxtup.members where voter = $1", [me]); },
  // Moves a profile to another device: a code that works once, for ten minutes.
  async move({ voter }) {
    const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", code = Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join("");
    await redis([["SET", "nxtup:move:" + code, voter, "EX", "600"]]);
    return { code };
  },
  async use(body, me, req) {
    const { code } = body;
    if (await tooMany(req, "codes", 30)) refuse("Too many tries. Wait an hour.", 429);
    const typed = String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const [voter] = typed.length === 8 ? await redis([["GETDEL", "nxtup:move:" + typed]]) : [];
    if (!voter) refuse("That code did not work. Get a new one on your other device.");
    const them = scramble(voter);
    await devices.remember(them, body.device, body.about);
    const { rows } = await db().query("select song from nxtup.votes join nxtup.signed using (voter) where voter = $1 and week = $2", [them, thisWeek()]);
    return { ...await mine(them), voter, voted: rows.map(r => r.song), week: thisWeek(), devices: await devices.list(them, body.device), fan: !!await one("select 1 from nxtup.fans where voter = $1", [them]) };
  },
  // Only people with a battle's or crew's link can see a picture, so only they can report it. It goes at once, for everyone.
  async report({ id, crew: from, who: person }, me) {
    let other;
    if (from) other = (await db().query("select voter from nxtup.members where crew = $1 and shown and voter <> $2", [String(from), me])).rows.find(m => who(m.voter, String(from)) === person)?.voter;
    else { const b = await find(id); other = b?.a === me ? b.b : b && (b.b === me || !b.b) ? b.a : null; }
    if (other) await db().query("update nxtup.photos set jpeg = null, reported_at = now() where voter = $1", [other]);
  },
  // Signs one device out. The profile and its votes stay, and a new code brings the device back.
  async disconnect({ id, device }, me) {
    const all = await devices.list(me, device), one = all.find(d => d.id === id);
    if (!one) refuse("That device has already gone.", 404);
    if (all.length < 2) refuse("This is your only device. Without it you could not get back in.");
    await devices.disconnect(me, id);
    return one.here ? { out: true } : {};
  },
  async forget(_, me) {
    for (const t of ["devices", "places", "seen", "quiet"]) await db().query(`delete from nxtup.${t} where voter = $1`, [me]);
    await db().query("delete from nxtup.photos where voter = $1 and reported_at is null", [me]);
    await db().query("update nxtup.photos set jpeg = null where voter = $1", [me]);
    await db().query("delete from nxtup.battles where a = $1 or b = $1", [me]);
    await db().query("delete from nxtup.members where voter = $1", [me]);
    await db().query("delete from nxtup.profiles where voter = $1", [me]);
  }
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "This is not connected yet" });
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    let body; try { body = req.body; } catch {}
    const job = Object.hasOwn(JOBS, body?.do) ? JOBS[body.do] : null;
    if (!job || !/^[0-9a-f-]{36}$/.test(body.voter)) refuse("Reload the page and try again.");
    const reading = ["me", "battle", "crew"].includes(body.do);
    // A whole hall of students can share one connection, so this only stops a flood.
    if (!reading && await tooMany(req, "social", 300)) refuse("Too many tries. Wait an hour.", 429);
    await ready();
    if (await devices.isOut(body.device)) return res.status(200).json({ out: true });
    const me = scramble(body.voter);
    if (body.about && body.do !== "use") await devices.remember(me, body.device, body.about);
    const extra = await job(body, me, req);
    const known = body.about && !extra?.out && body.do !== "forget" ? { devices: await devices.list(me, body.device) } : {};
    res.status(200).json({ ...await mine(me), ...known, ...extra });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error("Social failed:", e.code || e.name, e.message);
    res.status(502).json({ error: "That did not go through. Try again." });
  }
};
