// Upstash Redis. It counted the first votes. Now it holds the daily backups, away from the main database.
async function redis(commands) {
  const res = await fetch(process.env.KV_REST_API_URL + "/pipeline", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` },
    body: JSON.stringify(commands)
  });
  if (!res.ok) throw new Error("Redis answered " + res.status);
  return (await res.json()).map(r => { if (r.error) throw new Error(r.error); return r.result; });
}
module.exports = { redis };
