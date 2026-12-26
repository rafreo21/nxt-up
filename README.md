<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo-yellow.svg">
  <img src="logo-black.svg" alt="Nxxtup" width="360">
</picture>

# Nxxtup

**[nxxtup.vercel.app](https://nxxtup.vercel.app)**

A web channel for new Afrobeats videos, made for the UK. It switches on like an old TV and offers four shows:

- **Nonstop**: videos back to back.
- **Today's three**: three picks and why. They change by themselves every day.
- **Top 10**: a weekly countdown, ordered by fan votes.
- **Spotlight**: one new artist each week, always with links to their own music profiles. Fans pick the next one from three, and it changes by itself on Monday.

Videos play in YouTube's own player. This is a test version.

## Files

There is no build step. `npm install` fetches the one package the server code uses.

- `videos.js`: the videos, daily picks, starting Top 10 and spotlight artists. Edit this to change what plays.
- `app.js`: the player, the pages and the votes.
- `style.css` and `index.html`: the look and the layout. The logo is `logo-black.svg`, `logo-yellow.svg`, `icon.svg` for the tab and `logo-email.png` for emails: use it 32 pixels high or more. `nxxtup.png` shows when someone shares the link.
- `api/votes.js`: counts votes, one per song per browser each week. Weeks start on Monday, UK time. It also says which songs a fan voted for, so every page, tab and device shows the same hearts.
- `move.js`: brings people over from the old address with what they had saved. Someone who voted at both addresses becomes one fan again, so no song counts them twice.
- `api/spotlight.js`: whose week it is, the three names fans pick from, and their picks.
- `api/_db.js`: the database tables and who can reach them. New tables are added here as numbered steps, and build themselves on the next visit.
- `app.webmanifest`: makes it open full screen, with its own icon, when added to a home screen.
- `api/visit.js`, `api/numbers.js`: daily totals of visits and songs watched for 30 seconds or more, never about one person.
- `api/_devices.js`: the devices a fan is signed in on, and disconnecting one.
- `api/place.js`: carrying on where a fan stopped, on all their devices, without repeating songs.
- `api/fans.js`: first names and emails, needed before a fan's first vote and remembered by that browser. Emails are a separate choice. A vote without them does not count, and one email counts once however many browsers it is on. `privacy.html` explains what is kept.
- `social.js` and `api/social.js`: friend battles, crews and the "I called it" badge. `tools/badge.py` draws the badge. `send.js` does sharing and draws the "You called it" card. `credited.js` splits a song into its artists. `sheet.js` moves the panel on the Top 10 and profile pages, clear of the video.
- `profile.html`: a fan's own page, with their name, picture and liked songs. Friends in a battle see the same. A one-time code moves it to another device.
- `api/link.js`: shared links. It gives chat apps the right words, then sends people on to the song, battle or crew.
- `api/visit.js`: adds up visits, so we can see if fans come back the next week. It keeps totals only. `numbers.html` and `api/numbers.js` are the admin page: these totals, the fans and who voted for what. It needs the private link and a password, and neither is in the code.
- `api/_chart.js`: puts the songs in order. The chart, battles and badges all use it.
- `api/_emails.js`: the three emails, not sent by anything yet. `node tools/emails.js` makes `emails.html` to look at them.
- `api/_address.js`: catches typing slips, throwaway addresses and made-up ones at sign-up, without sending an email. `api/_throwaway.json` is the public domain list it uses.
- `api/daily.js`: saves a backup every morning. `tools/restore.js` puts one back.

## The name

It was called Nxt Up until 26 December 2026. The saved names inside the code (`nxtup`) still say so on purpose, because changing them would lose what fans have saved.

## Hosting

Import the repository into Vercel as it is, with no framework and no build command. For shared votes,
connect two free databases to the project from Vercel's Storage page, then deploy again:

- **Supabase** (Postgres) holds the votes. It adds `POSTGRES_URL`. Browsers cannot reach the tables, only the code in `api` can. Fans' random codes are stored scrambled.
- **Upstash** (Redis) holds 30 days of backups, away from the main database. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.

Without them the site still works, votes stay on each device, and the page says so.

Some labels do not allow their videos on free `vercel.app` addresses. Those are marked `own` in `videos.js`
and join the channel once the site has its own web address.

Add `?quiet` to the address to start muted. A tab left open picks up a new version by itself, the next time it is on the page with the four boxes.
