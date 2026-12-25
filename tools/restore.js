// Puts a daily backup into an empty database:  node tools/restore.js 2026-12-25
// Needs POSTGRES_URL, KV_REST_API_URL and KV_REST_API_TOKEN set in the terminal. Never save them in this folder.
process.env.RESTORING = "1"; // build the tables empty
const { gunzipSync } = require("zlib");
const { db, restore } = require("../api/_db.js");
const { redis } = require("../api/_redis.js");
(async () => {
  const [packed] = await redis([["GET", "nxtup:backup:" + process.argv[2]]]);
  if (!packed) throw new Error("There is no backup for that day");
  const data = JSON.parse(gunzipSync(Buffer.from(packed, "base64")));
  await restore(data);
  console.log("Restored", Object.entries(data).map(([t, rows]) => `${t}: ${rows.length}`).join(", "));
})().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => process.env.POSTGRES_URL && db().end());
