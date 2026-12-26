// The weekly chart: most votes first. On a tie, the song that got to that number first stays ahead.
// Songs without votes follow last week's votes and then our starting order. The page, the battles and the badge all use this one order.
const { CHANNEL, TOP10 } = require("./_videos.js");
const { db } = require("./_db.js");
const { DAY, weekStart, name } = require("./_week.js");
const listed = new Map(CHANNEL.map((v, i) => [v.id, i]));

async function chart(week, on = db()) {
  const last = name(new Date(new Date(week) - 7 * DAY));
  const { rows } = await on.query(
    "select week::text, song, count(*)::int as n, max(created_at) as at from nxtup.counted where week = any($1::date[]) group by 1, 2", [[week, last]]);
  const of = w => Object.fromEntries(rows.filter(r => r.week === w).map(r => [r.song, r.n]));
  const got = Object.fromEntries(rows.filter(r => r.week === week).map(r => [r.song, +r.at]));
  const counts = of(week), before = of(last), start = id => TOP10.includes(id) ? TOP10.indexOf(id) : 99;
  const order = [...new Set([...Object.keys(counts), ...Object.keys(before), ...TOP10])].filter(id => listed.has(id))
    .sort((a, b) => (counts[b] || 0) - (counts[a] || 0) || (got[a] || 0) - (got[b] || 0) || (before[b] || 0) - (before[a] || 0) || start(a) - start(b) || listed.get(a) - listed.get(b));
  return { week, counts, last: before, order };
}
// Once a week is over its Top 10 is written down, so an old result can never change.
async function topTen(week) {
  if (week >= name(weekStart())) return (await chart(week)).order.slice(0, 10);
  const find = async () => (await db().query("select songs from nxtup.charts where week = $1", [week])).rows[0]?.songs;
  const kept = await find();
  if (kept) return kept;
  await db().query("insert into nxtup.charts (week, songs) values ($1, $2) on conflict do nothing", [week, (await chart(week)).order.slice(0, 10)]);
  return find();
}
module.exports = { chart, topTen };
