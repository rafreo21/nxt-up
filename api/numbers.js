// The admin page: visits week by week, the most watched and most voted songs, who voted, and every fan who
// gave a name. It needs two things. The private link holds a long random key, and only its fingerprint is
// here. And a password, chosen the first time the page opens and kept only as a slow, salted scramble.
// To change the key, make a new long random one and put its sha256 here.
const { createHash, randomBytes, scrypt, timingSafeEqual } = require("crypto");
const { db, ready, scramble } = require("./_db.js");
const { weekStart, name } = require("./_week.js");
const tooMany = require("./_limit.js");
const KEY = "049d9df1c6639ef5faad21ad7c7cb5944a4288f8a2a91a00b177b06ea812d50d";
// The privacy page has said since then that we see how active a fan is, so nothing older is shown.
const SINCE = "2026-12-26T19:14:00Z";
const DAYS = 30, COOKIE = "nxtup_admin", PATH = "Path=/api/numbers; HttpOnly; Secure; SameSite=Strict";
const sha = text => createHash("sha256").update(text).digest("hex");
const slow = (password, salt) => new Promise((yes, no) => scrypt(password.normalize("NFKC"), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, out) => e ? no(e) : yes(out)));

async function letIn(res) {
  const token = randomBytes(32).toString("hex");
  await db().query("insert into nxtup.admin_open (token, until) values ($1, now() + $2 * interval '1 day')", [sha(token), DAYS]);
  res.setHeader("Set-Cookie", `${COOKIE}=${token}; Max-Age=${DAYS * 86400}; ${PATH}`);
}

async function everything() {
  // Everything counted, week by week, newest first. `days` are the visits from Monday to Sunday.
  const { rows: weeks } = await db().query(`with v as (
      select date_trunc('week', day)::date as week, sum(fans)::int as fans, sum(new)::int as new, sum(back)::int as back,
        array(select coalesce(sum(o.visits) filter (where o.day = d), 0)::int from generate_series(date_trunc('week', min(v.day)), date_trunc('week', min(v.day)) + interval '6 days', interval '1 day') d
          left join nxtup.visits o on o.day = d group by d order by d) as days
      from nxtup.visits v group by 1
    ), t as (select week, count(*)::int as votes from nxtup.counted group by 1),
    p as (select date_trunc('week', day)::date as week, sum(times)::int as plays from nxtup.watches group by 1),
    j as (select date_trunc('week', at at time zone 'Europe/London')::date as week, count(*)::int as joined from (select min(agreed_at) as at from nxtup.fans group by nxtup.inbox(email)) f group by 1),
    voted as (select distinct on (week) week, song, count(*)::int as n from nxtup.counted group by 1, 2 order by 1, 3 desc, min(created_at)),
    watched as (select distinct on (1) date_trunc('week', day)::date as week, song, sum(times)::int as n from nxtup.watches group by 1, 2 order by 1, 3 desc, 2)
    select to_char(week, 'YYYY-MM-DD') as week, coalesce(fans, 0) as fans, coalesce(new, 0) as new, coalesce(back, 0) as back, coalesce(days, '{0,0,0,0,0,0,0}') as days,
      coalesce(votes, 0) as votes, coalesce(plays, 0) as plays, coalesce(joined, 0) as joined,
      case when voted.n > 0 then array[voted.song, voted.n::text] end as voted, case when watched.n > 0 then array[watched.song, watched.n::text] end as watched
    from v full join t using (week) full join p using (week) full join j using (week) left join voted using (week) left join watched using (week)
    order by week desc limit 52`);
  const now = name(weekStart());
  const top = async sql => {
    const { rows } = await db().query(sql, [now]);
    return Object.fromEntries(["week", "ever"].map(k => [k, rows.filter(r => r[k]).sort((a, b) => b[k] - a[k]).map(r => [r.song, r[k]])]));
  };
  const watched = await top("select song, coalesce(sum(times) filter (where day >= $1), 0)::int as week, sum(times)::int as ever from nxtup.watches group by song order by song");
  const voted = await top("select song, count(*) filter (where week = $1)::int as week, count(*)::int as ever from nxtup.counted group by song order by song");
  // Everyone who gave a name, for the emails or for a battle or crew. Activity is a day and a number, never which songs.
  const { rows: fans } = await db().query(`with who as ( -- one line for each inbox, whatever number of browsers it is on
      select coalesce(s.inbox, voter) as person, voter, coalesce(p.name, f.name) as name, s.email, coalesce(f.agreed_at, p.updated_at) as joined, f.emails_at is not null as emails
      from nxtup.signed s join nxtup.fans f using (voter, email) full join nxtup.profiles p using (voter)
    ), active as (
      select voter, seen_at as at, null as song from nxtup.devices where seen_at >= $1 union all
      select voter, at, null from nxtup.places where at >= $1 union all
      select voter, at, song from nxtup.seen where at >= $1
    )
    select array_agg(distinct w.voter) as voters, (array_agg(w.name order by w.joined desc))[1] as name, max(w.email) as email, min(w.joined) as joined, bool_or(w.emails) as emails,
      bool_or(q.voter is not null) as quiet, max(a.at) as last, count(distinct a.song)::int as played
    from who w left join active a using (voter) left join nxtup.quiet q using (voter) group by w.person order by min(w.joined) desc, w.person`, [SINCE]);
  for (const f of fans) if (f.quiet) f.last = f.played = null;
  // Votes that count, and the ones waiting for a name and email.
  const { rows: votes } = await db().query(`select song, voter, week::text, created_at as at, true as counts from nxtup.counted
    union all select song, voter, week::text, created_at, false from nxtup.votes v where not exists (select from nxtup.fans f where f.voter = v.voter) order by at desc, song`);
  // A fan's scrambled code stays here. The page only needs to know which votes belong together.
  const place = new Map(fans.flatMap((f, i) => f.voters.map(v => [v, i]))), guests = new Map();
  for (const v of [...votes].reverse()) if (!place.has(v.voter) && !guests.has(v.voter)) guests.set(v.voter, guests.size + 1);
  return {
    now, weeks, watched, voted, since: SINCE,
    fans: fans.map(({ voters, ...f }) => f),
    votes: votes.map(v => ({ song: v.song, fan: place.get(v.voter) ?? null, guest: guests.get(v.voter) ?? null, now: v.week === now, at: v.at, counts: v.counts })),
    guests: guests.size
  };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const key = String(req.headers.authorization || "").replace(/^Bearer /, "");
  if (sha(key) !== KEY) return res.status(401).json({ error: "Not allowed" });
  if (!process.env.POSTGRES_URL) return res.status(503).json({ error: "Not connected yet" });
  try {
    await ready();
    const { rows: [admin] } = await db().query("select salt, hash from nxtup.admin");
    const [, token] = String(req.headers.cookie || "").match(/(?:^|;\s*)nxtup_admin=([0-9a-f]{64})(?:;|$)/) || [];
    if (req.method === "GET") {
      const open = admin && token && (await db().query("select 1 from nxtup.admin_open where token = $1 and until > now()", [sha(token)])).rows.length;
      return open ? res.status(200).json(await everything()) : res.status(200).json({ ask: admin ? "password" : "new" });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST" });
    let body; try { body = req.body; } catch {}
    if (body?.do === "lock") {
      if (token) await db().query("delete from nxtup.admin_open where token = $1", [sha(token)]);
      res.setHeader("Set-Cookie", `${COOKIE}=; Max-Age=0; ${PATH}`);
      return res.status(200).json({ ask: "password" });
    }
    const password = body?.password;
    if (!["new", "password"].includes(body?.do) || typeof password !== "string" || password.length > 200) return res.status(400).json({ error: "Reload the page and try again." });
    if (await tooMany(req, "admin", 10)) return res.status(429).json({ error: "Too many tries. Wait an hour." });
    if (body.do === "new") {
      if ([...password].length < 10) return res.status(400).json({ error: "Use 10 characters or more." });
      const salt = randomBytes(16).toString("hex"), hash = (await slow(password, salt)).toString("hex");
      // Only the first one counts. After that nobody can choose another from the page.
      const { rowCount } = await db().query("insert into nxtup.admin (salt, hash) values ($1, $2) on conflict do nothing", [salt, hash]);
      if (!rowCount) return res.status(409).json({ error: "A password has already been chosen. Reload the page." });
    } else if (!admin || !timingSafeEqual(await slow(password, admin.salt), Buffer.from(admin.hash, "hex"))) return res.status(403).json({ error: "That password is not right." });
    // This browser is left out of the totals, but its owner should still see their own activity.
    if (/^[0-9a-f-]{36}$/.test(body.voter)) await db().query("delete from nxtup.quiet where voter = $1", [scramble(body.voter)]);
    await letIn(res);
    res.status(200).json(await everything());
  } catch (e) {
    console.error("Numbers failed:", e.code || e.name);
    res.status(502).json({ error: "The page did not load. Try again in a minute." });
  }
};
