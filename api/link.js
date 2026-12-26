// Shared links: /s/<song>, /battle/<code> and /crew/<code>. Chat apps read the words here to build
// their preview, so the preview names what was shared. People go straight on to the real page.
const { CHANNEL } = require("./_videos.js");
const clean = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

module.exports = (req, res) => {
  const { kind, id = "" } = req.query, song = kind === "song" && CHANNEL.find(v => v.id === id);
  const voted = song && req.query.vote !== undefined;
  const [to, title, text] =
    song ? [`/?v=${song.id}${voted ? "&vote" : ""}`, `${song.title} by ${song.artist}`, voted ? "I voted for this one. Who gets yours?" : "Watch it on Nxxtup."]
    : /^[\w-]{1,40}$/.test(id) && kind === "battle" ? [`/?battle=${id}`, "Can you beat my three songs?", "Pick yours on Nxxtup. Highest in the chart wins."]
    : /^[\w-]{1,40}$/.test(id) && kind === "crew" ? [`/?crew=${id}`, "Join my crew on Nxxtup", "Your votes count for the crew."]
    : ["/", "Nxxtup", "New Afrobeats videos, nonstop."];
  const home = "https://nxt-up-seven.vercel.app";
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.setHeader("cache-control", "public, max-age=0, s-maxage=300");
  res.status(200).end(`<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${clean(title)} | Nxxtup</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nxxtup">
<meta property="og:title" content="${clean(title)}">
<meta property="og:description" content="${clean(text)}">
<meta property="og:image" content="${home}/preview.png?v=2">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Nxxtup">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#15120c">
<style>body{margin:0;background:#15120c}a{display:block;padding:24px;color:#f7b500;font:700 20px sans-serif}</style>
<script>location.replace(${JSON.stringify(to)})</script>
</head><body><noscript><a href="${clean(to)}">Open Nxxtup</a></noscript></body></html>`);
};
