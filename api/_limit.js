// Slows down anyone who tries something too often from one connection. It keeps a scrambled copy of the
// internet address, which is forgotten after an hour.
const { createHash } = require("crypto");
const { redis } = require("./_redis.js");
module.exports = async function tooMany(req, what, most) {
  if (!process.env.KV_REST_API_URL) return false;
  const from = String(req.headers["x-real-ip"] || "unknown");
  const key = `nxtup:tries:${what}:` + createHash("sha256").update(process.env.KV_REST_API_TOKEN + from).digest("hex").slice(0, 32);
  const [, n] = await redis([["SET", key, "0", "NX", "EX", "3600"], ["INCR", key]]);
  return n > most;
};
