# Nxt Up

A web channel for new Afrobeats videos, made for the UK. It switches on like an old TV and offers four shows:

- **Nonstop**: videos back to back.
- **Today's three**: three daily picks and why they were picked.
- **Top 10**: a weekly countdown, ordered by fan votes.
- **Spotlight**: one new artist each week, always with links to their own music profiles.

Videos play in YouTube's own player. This is a test version.

## Files

There is no build step.

- `videos.js`: the videos, daily picks, starting Top 10 and spotlight artist. Edit this to change what plays.
- `app.js`: the player, the pages and the votes.
- `style.css` and `index.html`: the look and the layout.
- `api/votes.js`: counts votes, one per song per browser each week. Weeks start on Monday, UK time.

## Hosting

Import the repository into Vercel as it is, with no framework and no build command. For shared votes,
connect an Upstash Redis database to the project. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`;
deploy again afterwards. Vote counts are kept for 60 days under names that start with `nxtup:`. Without them the site still works, votes stay on each device, and the page says so.

Some labels do not allow their videos on free `vercel.app` addresses. Those are marked `own` in `videos.js`
and join the channel once the site has its own web address.

Add `?quiet` to the address to start muted.
