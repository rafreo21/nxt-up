// The devices one fan uses. Each browser that is signed in makes up its own random code, kept here scrambled,
// and says what kind it is. The list only goes back to someone who holds the same profile code.
const { randomBytes } = require("crypto");
const { db, scramble } = require("./_db.js");
const KINDS = ["iPhone", "iPad", "Android phone", "Android tablet", "Mac", "Windows PC", "Chromebook", "Linux PC", "Device"];
const WAYS = ["App", "Safari", "Chrome", "Edge", "Firefox", "Opera", "Samsung Internet", "Browser"];
const MOST = 20;
const hidden = code => typeof code === "string" && /^[0-9a-f]{32}$/.test(code) ? scramble("device:" + code) : null;

// Was this device disconnected by its owner? Then the page clears itself, see signOut in move.js.
async function isOut(code) {
  const device = hidden(code);
  return !!device && (await db().query("select 1 from nxtup.devices where device = $1 and out_at is not null", [device])).rows.length > 0;
}
async function remember(voter, code, about) {
  const device = hidden(code);
  if (!device || !KINDS.includes(about?.kind) || !WAYS.includes(about?.way)) return;
  await db().query(`insert into nxtup.devices (device, id, voter, kind, way) values ($1, $2, $3, $4, $5)
    on conflict (device) do update set voter = excluded.voter, kind = excluded.kind, way = excluded.way, seen_at = now()
    where nxtup.devices.out_at is null`, [device, randomBytes(9).toString("base64url"), voter, about.kind, about.way]);
  await db().query(`delete from nxtup.devices where out_at is null and voter = $1 and device in
    (select device from nxtup.devices where voter = $1 and out_at is null order by seen_at desc offset ${MOST})`, [voter]);
}
async function list(voter, code) {
  const { rows } = await db().query(`select id, kind, way, device = $2 as here, seen_at as seen from nxtup.devices
    where voter = $1 and out_at is null and seen_at > now() - interval '90 days' order by device = $2 desc, seen_at desc`, [voter, hidden(code) || ""]);
  return rows;
}
// Forgets what it was and whose, but remembers that it is out until it has been told.
const disconnect = async (voter, id) => (await db().query(`update nxtup.devices set out_at = now(), voter = null, kind = null, way = null
  where voter = $1 and id = $2 and out_at is null`, [voter, String(id)])).rowCount;
const tidy = () => db().query(`delete from nxtup.devices where seen_at < now() - interval '90 days' and out_at is null
  or out_at < now() - interval '2 years'`);
module.exports = { isOut, remember, list, disconnect, tidy };
