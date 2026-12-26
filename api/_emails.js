// The three emails fans can ask for. Nothing sends them yet. Each takes plain details and gives back a
// subject and a page that works in mail apps: tables, and styles on each part. The logo is the only picture, and
// apps that block pictures show the name in its place.
const SITE = "https://nxxtup.vercel.app/";
const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BIG = "font-family:'Arial Black',Arial,sans-serif;font-weight:900;letter-spacing:-.03em";
const TEXT = "font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#15120c";

const page = ({ subject, peek, headline, body, button, link, stop }) => ({
  subject,
  html: `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><title>${safe(subject)}</title></head>
<body style="margin:0;padding:0;background:#fffaf0">
<div style="display:none;max-height:0;overflow:hidden">${safe(peek)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffaf0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="background:#f7b500;padding:22px 24px 26px">
<img src="${SITE}logo-email.png" alt="Nxxtup" width="131" height="32" style="display:block;border:0;${BIG};font-size:18px;color:#15120c">
<h1 style="${BIG};margin:26px 0 0;font-size:36px;line-height:1.05;color:#15120c">${safe(headline)}</h1>
</td></tr>
<tr><td style="padding:22px 24px 8px;${TEXT}">${body}</td></tr>
<tr><td style="padding:12px 24px 30px"><a href="${safe(link)}" style="display:inline-block;background:#15120c;color:#fffaf0;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 22px;border-radius:6px">${safe(button)}</a></td></tr>
<tr><td style="background:#15120c;padding:16px 24px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#c9bfa8">You asked Nxxtup for these emails. Never more than two a week.<br>Nxxtup is run by ehllo Ltd. Questions? <a href="mailto:support@ehllo.io" style="color:#fffaf0">support@ehllo.io</a><br><a href="${safe(stop)}" style="color:#fffaf0">Stop these emails</a> &nbsp; <a href="${SITE}privacy.html" style="color:#fffaf0">What we keep and why</a></td></tr>
</table></td></tr></table></body></html>`
});
const para = s => `<p style="margin:0 0 14px">${s}</p>`;
// Rows of a chart. The fan's own songs are filled yellow and say so, so colour is never the only sign.
const chart = rows => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 14px">${rows.map(r => `<tr>
<td width="44" style="${BIG};font-size:20px;color:#15120c;padding:9px 0 9px 12px;border-bottom:1px solid #15120c${r.mine ? ";background:#f7b500" : ""}">${safe(r.place)}</td>
<td style="${TEXT};line-height:1.3;padding:9px 12px 9px 4px;border-bottom:1px solid #15120c${r.mine ? ";background:#f7b500" : ""}"><b>${safe(r.title)}</b>${r.mine ? ' <span style="font-size:12px;font-weight:bold">(your vote)</span>' : ""}<br><span style="font-size:14px">${safe(r.artist)}</span></td></tr>`).join("")}</table>`;

const climbed = ({ name, song, from, to, rows, stop }) => page({
  subject: `Your song just climbed to number ${to}.`, peek: `${song.title} was No. ${from}.`,
  headline: `${song.title} is up to No. ${to}`,
  body: para(`${safe(name)}, you voted for <b>${safe(song.title)}</b> by ${safe(song.artist)}. It was No. ${from}, and now it's No. ${to}.`) + chart(rows),
  button: "See the Top 10", link: SITE + "#countdown", stop
});
const topTen = ({ name, rows, stop }) => {
  const n = rows.filter(r => r.mine).length;
  return page({
    subject: "The Top 10 is out. Did your pick make it?", peek: "See where your songs finished this week.",
    headline: "This week's Top 10",
    body: para(`${safe(name)}, ${n ? `${n === 1 ? "one of your songs" : `${n} of your songs`} made it.` : "none of your songs made it this time. A new week of voting is open."}`) + chart(rows),
    button: "Play the countdown", link: SITE + "#countdown", stop
  });
};
const beaten = ({ name, friend, mine, theirs, link, stop }) => page({
  subject: `${friend} beat your Top 3. Want a rematch?`, peek: `${theirs.points} points to ${mine.points}.`,
  headline: `${friend} won, ${theirs.points} to ${mine.points}`,
  body: para(`${safe(name)}, your three songs scored ${mine.points} points this week. ${safe(friend)}'s scored ${theirs.points}.`) +
    [[`${friend}'s Top 3`, theirs], ["Your Top 3", mine]].map(([who, s]) => para(`<b>${safe(who)}</b><br>${s.songs.map(safe).join("<br>")}`)).join(""),
  button: "Ask for a rematch", link, stop
});
module.exports = { climbed, topTen, beaten };
