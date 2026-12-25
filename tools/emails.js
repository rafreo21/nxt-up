// Makes emails.html, a page to look at the three emails with made-up people and numbers.
// Run: node tools/emails.js
const fs = require("fs"), path = require("path"), { climbed, topTen, beaten } = require("../api/_emails.js");
const { CHANNEL } = require("../api/_videos.js");
global.window ??= {};
const song = id => { const v = CHANNEL.find(x => x.id === id); return { title: v.title, artist: v.artist }; };
const ten = global.window.TOP10.slice(0, 10).map((id, i) => ({ place: i + 1, ...song(id) }));
// Points: 10 for No. 1 down to 1 for No. 10.
const stop = "#", third = ten[2];
const all = [
  climbed({ name: "Ada", song: third, from: 6, to: 3, rows: ten.slice(1, 4).map(r => ({ ...r, mine: r === third })), stop }),
  topTen({ name: "Ada", rows: ten.map((r, i) => ({ ...r, mine: i === 2 || i === 7 })), stop }),
  beaten({ name: "Ada", friend: "Tolu", mine: { points: 13, songs: [ten[2], ten[7], ten[8]].map(s => s.title) }, theirs: { points: 22, songs: [ten[0], ten[3], ten[5]].map(s => s.title) }, link: "#", stop })
];
const attr = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
fs.writeFileSync(path.join(__dirname, "../emails.html"), `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Emails to look at | Nxt Up</title>
<style>body{margin:0;padding:24px;background:#e9e2d2;color:#15120c;font:16px/1.45 Arial,sans-serif}h1{margin:0 0 6px;font-size:26px}
.all{display:flex;flex-wrap:wrap;gap:28px;margin-top:24px;align-items:flex-start}section{flex:1 1 320px;max-width:520px;min-width:0}
h2{margin:0 0 10px;font-size:17px}h2 span{display:block;font-size:13px;font-weight:400}iframe{display:block;width:100%;height:600px;border:0;border-radius:8px;background:#fffaf0}</style></head>
<body><h1>The three emails</h1><p style="margin:0">Examples only. The people, places and points are made up, and nothing has been sent.</p><div class="all">
${all.map(e => `<section><h2><span>Subject</span>${e.subject}</h2><iframe title="${attr(e.subject)}" srcdoc="${attr(e.html)}" onload="this.style.height=this.contentDocument.documentElement.scrollHeight+'px'"></iframe></section>`).join("\n")}
</div></body></html>
`);
