// The database: Supabase Postgres. Only this server code can reach the tables. They sit in their own
// schema, which Supabase does not offer to browsers, and row level security is on with nobody let in.
const { Pool } = require("pg");
const { createHash } = require("crypto");
const { gunzipSync } = require("zlib");
const { redis } = require("./_redis.js");

// Supabase's own certificate, so the connection is encrypted and we know who is at the other end.
const CA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

let pool;
function db() {
  if (pool) return pool;
  const url = new URL(process.env.POSTGRES_URL);
  url.search = "";
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  pool = new Pool({ connectionString: url.href, max: 3, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10000, ssl: local ? false : { ca: CA } });
  pool.on("error", e => console.error("Idle connection:", e.message));
  return pool;
}
// A fan's random code is stored scrambled, so the tables and backups never hold one that works.
const scramble = code => createHash("sha256").update("nxtup:" + code).digest("hex");

// Changes to the tables, oldest first. Each runs once. Never edit one that has run: add another.
const STEPS = [
  async run => {
    await run(`create table nxtup.votes (
      week date not null,
      song text not null,
      voter text not null,
      created_at timestamptz not null default now(),
      primary key (week, song, voter)
    )`);
    await run("alter table nxtup.votes enable row level security");
  },
  async run => {
    // Which artist had the Spotlight each week, and the three names fans could pick from.
    await run("create table nxtup.spotlights (week date primary key, artist text not null, choices text[] not null)");
    await run(`create table nxtup.spotlight_votes (
      week date not null,
      voter text not null,
      artist text not null,
      created_at timestamptz not null default now(),
      primary key (week, voter)
    )`);
    await run("alter table nxtup.spotlights enable row level security");
    await run("alter table nxtup.spotlight_votes enable row level security");
  },
  async run => {
    // Fans who asked for emails. `confirmed_at` stays empty until they press a link in a first email,
    // because anyone can type anyone's address. Send nothing else to an address that is not confirmed.
    await run(`create table nxtup.fans (
      email text primary key,
      name text not null,
      voter text not null,
      agreed_at timestamptz not null default now(),
      confirmed_at timestamptz,
      stop uuid not null unique default gen_random_uuid()
    )`);
    await run("create index on nxtup.fans (voter)");
    await run("alter table nxtup.fans enable row level security");
  },
  async run => {
    // The badge: was the song outside the Top 10 at the time of the vote, and when did it get in?
    await run("alter table nxtup.votes add column early boolean");
    await run("create index on nxtup.votes (voter)");
    await run("create table nxtup.reached (week date not null, song text not null, at timestamptz not null default now(), primary key (week, song))");
    await run("create table nxtup.charts (week date primary key, songs text[] not null)");
    // What friends see. The picture sits in its own table, which the backups leave out.
    await run("create table nxtup.profiles (voter text primary key, name text not null, updated_at timestamptz not null default now())");
    await run("create table nxtup.photos (voter text primary key, jpeg text, reported_at timestamptz)");
    // A battle gets its week when the friend takes it.
    await run(`create table nxtup.battles (
      id text primary key, created_at timestamptz not null default now(), week date,
      a text not null, a_songs text[] not null, b text, b_songs text[]
    )`);
    await run("create index on nxtup.battles (a)");
    await run("create index on nxtup.battles (b)");
    // Anyone can start a crew for a uni or city, but only one for each artist. Each fan is in one crew.
    await run("create table nxtup.crews (id text primary key, kind text not null, name text not null, artist text not null, created_at timestamptz not null default now())");
    await run("create unique index on nxtup.crews (kind, name, artist) where kind <> 'chat'");
    await run("create table nxtup.members (voter text primary key, crew text not null, joined_at timestamptz not null default now())");
    await run("create index on nxtup.members (crew)");
    for (const t of ["reached", "charts", "profiles", "photos", "battles", "crews", "members"]) await run(`alter table nxtup.${t} enable row level security`);
  },
  async run => {
    // Totals for each day, and nothing about any one fan. See api/visit.js.
    await run(`create table nxtup.visits (
      day date primary key,
      visits int not null default 0,
      fans int not null default 0,
      new int not null default 0,
      back int not null default 0
    )`);
    await run("alter table nxtup.visits enable row level security");
  },
  async run => {
    // One leftover vote, almost certainly from a test of shared links. Raf asked for it to go on 26 December 2026.
    const { rowCount } = await run(`delete from nxtup.votes where week = '2026-12-21' and song = '4u5QGca30BM'
      and created_at >= '2026-12-25T18:47:05Z' and created_at < '2026-12-25T18:47:06Z'`);
    if (rowCount > 1) throw new Error("More than one vote matched, so none was removed");
  },
  async run => {
    // How many times each song was watched each day. Totals only, like the visits.
    await run("create table nxtup.watches (day date not null, song text not null, times int not null default 0, primary key (day, song))");
    await run("alter table nxtup.watches enable row level security");
  },
  async run => {
    // The devices a fan is signed in on. See api/_devices.js.
    await run(`create table nxtup.devices (
      device text primary key, id text not null unique, voter text, kind text, way text,
      seen_at timestamptz not null default now(), out_at timestamptz
    )`);
    await run("create index on nxtup.devices (voter)");
    await run("alter table nxtup.devices enable row level security");
  },
  async run => {
    // Where a signed-in fan stopped in each show, and the songs they have played. See api/place.js.
    await run("create table nxtup.places (voter text not null, show text not null, song text, sec int not null default 0, at timestamptz not null, primary key (voter, show))");
    await run("create table nxtup.seen (voter text not null, song text not null, at timestamptz not null, primary key (voter, song))");
    for (const t of ["places", "seen"]) await run(`alter table nxtup.${t} enable row level security`);
  },
  async run => {
    // Crews now show who is in them. Anyone who joined before that was told only a number shows, so they
    // stay unnamed until they say yes. Left empty for them, so older backups still go back in.
    await run("alter table nxtup.members add column shown boolean");
  },
  async run => {
    // The admin page: one password, chosen the first time it opens, and the browsers that typed it. See api/numbers.js.
    await run("create table nxtup.admin (one boolean primary key default true check (one), salt text not null, hash text not null, set_at timestamptz not null default now())");
    await run("create table nxtup.admin_open (token text primary key, until timestamptz not null)");
    // Signed-in fans who asked not to be counted, so the admin page does not show how active they are.
    await run("create table nxtup.quiet (voter text primary key)");
    for (const t of ["admin", "admin_open", "quiet"]) await run(`alter table nxtup.${t} enable row level security`);
  },
  async run => {
    // A name and email are now needed to vote, so agreeing to emails is a separate choice. Until now everyone had ticked it.
    await run("alter table nxtup.fans add column emails_at timestamptz");
    await run("update nxtup.fans set emails_at = agreed_at");
    // The same email on two browsers is one fan, so an address can be here once for each browser.
    await run("alter table nxtup.fans drop constraint fans_pkey");
    await run("alter table nxtup.fans add primary key (email, voter)");
    // Votes with a name and email behind them, and then only one for each email. All the counting uses these.
    // Votes without one stay in the table and count from the moment their fan signs up.
    await run(`create view nxtup.signed as select distinct on (voter) voter, email from nxtup.fans order by voter, agreed_at desc, email`);
    await run(`create view nxtup.counted as select distinct on (v.week, v.song, s.email) v.week, v.song, v.voter, v.created_at, s.email
      from nxtup.votes v join nxtup.signed s using (voter) order by v.week, v.song, s.email, v.created_at`);
    await run(`create view nxtup.picked as select distinct on (v.week, s.email) v.week, v.artist, v.voter
      from nxtup.spotlight_votes v join nxtup.signed s using (voter) order by v.week, s.email, v.created_at desc`);
  },
  async run => {
    // ada+1@gmail.com, a.da@gmail.com and ada@gmail.com all land in one inbox, so they are one fan. The address stays as typed.
    await run(`create function nxtup.inbox(email text) returns text language sql immutable as $$
      select case when n = '' then lower(email) when d in ('gmail.com', 'googlemail.com') then replace(n, '.', '') || '@gmail.com' else n || '@' || d end
      from (select split_part(split_part(lower(email), '@', 1), '+', 1) as n, split_part(lower(email), '@', 2) as d) x $$`);
    await run(`create or replace view nxtup.signed as select distinct on (voter) voter, email, nxtup.inbox(email) as inbox from nxtup.fans order by voter, agreed_at desc, email`);
    await run(`create or replace view nxtup.counted as select distinct on (v.week, v.song, s.inbox) v.week, v.song, v.voter, v.created_at, s.email, s.inbox
      from nxtup.votes v join nxtup.signed s using (voter) order by v.week, v.song, s.inbox, v.created_at`);
    await run(`create or replace view nxtup.picked as select distinct on (v.week, s.inbox) v.week, v.artist, v.voter
      from nxtup.spotlight_votes v join nxtup.signed s using (voter) order by v.week, s.inbox, v.created_at desc`);
  }
];

// A brand new database starts from the newest backup, so moving to another one loses nothing.
async function refill(run) {
  if (!process.env.KV_REST_API_URL || process.env.RESTORING) return;
  const [saved] = await redis([["KEYS", "nxtup:backup:2*"]]);
  if (!saved.length) return;
  const [packed] = await redis([["GET", saved.sort().pop()]]);
  await fill(run, JSON.parse(gunzipSync(Buffer.from(packed, "base64"))));
}
async function fill(run, data) {
  for (const [t, rows] of Object.entries(data)) if (t !== "steps" && /^[a-z_]+$/.test(t))
    await run(`insert into nxtup.${t} select * from json_populate_recordset(null::nxtup.${t}, $1::json)`, [JSON.stringify(rows)]);
}

async function migrate() {
  const { rows: [{ there }] } = await db().query("select to_regclass('nxtup.steps') is not null as there");
  if (there) {
    const { rows: [{ done }] } = await db().query("select count(*)::int as done from nxtup.steps");
    if (done >= STEPS.length) return done;
  }
  const client = await db().connect();
  const run = (sql, values) => client.query(sql, values);
  try {
    await run("begin");
    await run("select pg_advisory_xact_lock(820264)"); // two visitors at once must not both build the tables
    await run("create schema if not exists nxtup");
    await run("revoke all on schema nxtup from public");
    await run("create table if not exists nxtup.steps (id int primary key, at timestamptz not null default now())");
    await run("alter table nxtup.steps enable row level security");
    const { rows: [{ done }] } = await run("select count(*)::int as done from nxtup.steps");
    for (let i = done; i < STEPS.length; i++) {
      await STEPS[i](run);
      await run("insert into nxtup.steps (id) values ($1)", [i + 1]);
    }
    if (!done) await refill(run);
    await run("commit");
  } catch (e) {
    await run("rollback").catch(() => {});
    throw e;
  } finally { client.release(); }
  return STEPS.length;
}
// Checked once each time the server starts up.
let checked;
const ready = () => checked ??= migrate().catch(e => { checked = null; throw e; });

const TABLES = "select tablename from pg_tables where schemaname = 'nxtup' order by 1";
async function dump() {
  const out = {};
  for (const { tablename: t } of (await db().query(TABLES)).rows) if (!["photos", "admin_open"].includes(t)) // pictures are too big, and fans expect them gone when deleted
    out[t] = (await db().query(`select coalesce(json_agg(x), '[]')::text as rows from nxtup."${t}" x`)).rows[0].rows;
  return Object.fromEntries(Object.entries(out).map(([t, rows]) => [t, JSON.parse(rows)]));
}
// Puts a backup into empty tables. All of it goes in, or none of it.
async function restore(data) {
  await ready();
  const client = await db().connect();
  try {
    await client.query("begin");
    for (const { tablename: t } of (await client.query(TABLES)).rows) {
      const { rows: [{ n }] } = await client.query(`select count(*)::int as n from nxtup."${t}"`);
      if (n && t !== "steps") throw new Error(`The table ${t} is not empty, so nothing was restored`);
    }
    await fill((sql, values) => client.query(sql, values), data);
    await client.query("commit");
  } catch (e) { await client.query("rollback"); throw e; } finally { client.release(); }
}
module.exports = { db, ready, scramble, dump, restore };
