// Shared weekly votes, one per song per browser. GET reads the chart, POST adds or removes a vote.
// Upstash Redis fills in the two settings below when it is connected to the Vercel project.
global.window = {};
global.location = { hostname: "" };
require("../videos.js");
const songs = new Set(global.window.CHANNEL.map(v => v.id));

const DAY = 864e5;
// The week starts on Monday in the UK. Its name is that Monday's date.
function weekStart(now = new Date()) {
  const uk = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
  const day = new Date(uk + "T00:00:00Z");
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY);
}
const name = date => date.toISOString().slice(0, 10);
const chart = week => `nxtup:chart:${week}`;

// One step inside Redis, so two taps at once can never count twice.
const VOTE = `
local changed
if ARGV[2] == "1" then changed = redis.call("SADD", KEYS[2], ARGV[1])
else changed = -redis.call("SREM", KEYS[2], ARGV[1]) end
if changed ~= 0 then redis.call("ZINCRBY", KEYS[1], changed, ARGV[3]) end
redis.call("EXPIRE", KEYS[1], 5184000)
redis.call("EXPIRE", KEYS[2], 5184000)
return changed`;

async function redis(commands) {
  const res = await fetch(process.env.KV_REST_API_URL + "/pipeline", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` },
    body: JSON.stringify(commands)
  });
  if (!res.ok) throw new Error("Redis answered " + res.status);
  return (await res.json()).map(r => { if (r.error) throw new Error(r.error); return r.result; });
}
const toCounts = flat => {
  const out = {};
  for (let i = 0; i < flat.length; i += 2) if (Number(flat[i + 1]) > 0) out[flat[i]] = Number(flat[i + 1]);
  return out;
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.KV_REST_API_URL) return res.status(503).json({ error: "Votes are not connected yet" });
  const monday = weekStart(), week = name(monday), last = name(new Date(monday - 7 * DAY));
  const read = [week, last].map(w => ["ZRANGE", chart(w), "0", "-1", "WITHSCORES"]);
  try {
    if (req.method === "GET") {
      const [now, before] = await redis(read);
      return res.status(200).json({ week, counts: toCounts(now), last: toCounts(before) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST" });
    let body; try { body = req.body; } catch {}
    const { id, voter, on } = body || {};
    if (!songs.has(id) || !/^[0-9a-f-]{36}$/.test(voter) || typeof on !== "boolean")
      return res.status(400).json({ error: "That vote is not valid" });
    const [, now, before] = await redis([
      ["EVAL", VOTE, "2", chart(week), `nxtup:voters:${week}`, `${id}|${voter}`, on ? "1" : "0", id], ...read]);
    res.status(200).json({ week, counts: toCounts(now), last: toCounts(before) });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Votes are not working right now" });
  }
};
module.exports.weekStart = weekStart;
