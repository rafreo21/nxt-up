"use strict";
const $ = id => document.getElementById(id);
const ALL = window.CHANNEL, PICKS = window.PICKS;
const byId = id => ALL.find(v => v.id === id);
const params = new URLSearchParams(location.search);
const quiet = params.has("quiet"); // starts muted, for desk testing

// ---- Saved in this browser only
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("nxtup." + k)) ?? d; } catch { return d; } },
  set(k, v) { if (window.gone) return; try { localStorage.setItem("nxtup." + k, JSON.stringify(v)); window.carry?.(); } catch {} },
  drop(k) { try { localStorage.removeItem("nxtup." + k); } catch {} }
};
const votes = store.get("votes", {});

// ---- Playing order: leaves out dropped videos and ones that can't play here
const broken = new Set();
const shared = byId(params.get("v"));
const playable = v => !broken.has(v.id) && votes[v.id] !== "drop";
// Where this fan stopped in each show, and what they have played, oldest first. See "Carrying on" below.
const places = store.get("places", {}), seen = store.get("seen", []).filter(byId);
const wasOn = byId(places.channel?.id);
let current = shared || (wasOn && playable(wasOn) ? wasOn : ALL.find(v => playable(v) && !seen.includes(v.id)) || byId(seen.find(id => playable(byId(id)))) || ALL[0]);
// A show is a short running order, such as the countdown. When it ends, the channel
// carries on from the video it was on before the show started.
let SPOT = window.ARTISTS[0], choices = [], picks = {}; // the server says whose week it is
let TEN = window.TOP10.map(byId); // our own order until votes come in
const SERVICES = { spotify: "Spotify", applemusic: "Apple Music", youtubemusic: "YouTube Music", soundcloud: "SoundCloud", amazonmusic: "Amazon Music" };
const three = { name: "Today's three", items: PICKS.map(p => byId(p.id)) };
const countdown = { name: "Top 10", items: [...TEN].reverse(), tag: v => { const n = (sharing ? ranking().indexOf(v.id) : TEN.indexOf(v)) + 1; return n ? `No. ${n}` : ""; } };
const spotlight = { name: "Spotlight", items: [], tag: v => {
  const next = choices.find(a => a.videos[0] === v.id);
  return next && !SPOT.videos.includes(v.id) ? `Next week's artist? ${next.name}` : "";
} };
// The artist's own videos, then one from each name fans can pick from.
const fillSpotlight = () => {
  spotlight.items = [...new Set([...SPOT.videos, ...choices.map(a => a.videos[0])])].map(byId).filter(Boolean);
};
fillSpotlight();
const SHOWS = { channel: null, three, countdown, spotlight };
const keyOf = s => Object.keys(SHOWS).find(k => SHOWS[k] === s);
let show = null, resume = current, page = "home";
// Up next is the real queue: whatever is at the top plays next, always.
// Songs this fan has not played yet come first, on any of their devices. Once all of them have been
// played, the one played longest ago comes round.
const LENGTH = 15;
const around = v => { const at = ALL.indexOf(v); return [...ALL.slice(at), ...ALL.slice(0, at)]; };
let order = around(current);
let queue = [], plays = 0;
const heard = new Map(seen.map(id => [byId(id), ++plays])); // when each video last played, as a running count
const passed = new Map(); // skipped over without playing: these wait behind the others that are still new
function upNext() {
  const free = v => playable(v) && v !== current && v !== resume;
  queue = queue.filter(free);
  const rest = order.filter(v => free(v) && !queue.includes(v)).sort((a, b) => (heard.get(a) || 0) - (heard.get(b) || 0) || (passed.get(a) || 0) - (passed.get(b) || 0));
  queue = [...queue, ...rest].slice(0, LENGTH);
  return queue = [...queue.filter(v => !heard.has(v)), ...queue.filter(v => heard.has(v))]; // new ones stay in front
}
// Picking a song further down skips the ones above it. They go behind the other new ones.
function skipTo(v) {
  for (const over of queue.splice(0, Math.max(0, queue.indexOf(v)))) (heard.has(over) ? heard : passed).set(over, ++plays);
}
function following() {
  const later = show ? show.items.slice(show.items.indexOf(current) + 1).find(playable) : null;
  return later || upNext()[0];
}

// ---- Player state
let player, ready = false, started = false, waiting = null, skipping = null, errorsInRow = 0, advancing = false;
let showing = false; // true once the current video has really started

// The start screen is replaced by the channel, never laid over the player.
function openChannel() {
  if (document.body.classList.contains("open")) return;
  document.body.classList.remove("warming");
  document.body.classList.add("open");
  document.querySelector('meta[name="theme-color"]').content = "#f7b500"; // the phone's own bar matches the page
  document.querySelector("meta[name=theme-color]").content = "#f7b500";
  scrollTo(0, 0);
  $("where").focus({ preventScroll: true });
}

// ---- Pages: the four boxes, or one show. The browser's back button works too.
function setPage(to, how) {
  if (to === page) return;
  page = document.body.dataset.page = to;
  if (asking) stopAsking();
  window.sheet?.close(true);
  $("where").textContent = to === "home" ? "Pick a show" : SHOWS[to]?.name || "Nonstop";
  $("said").textContent = "";
  if (how) history[how + "State"]({ page: to }, "", to === "home" ? location.pathname + location.search : "#" + to);
  scrollTo({ top: 0, behavior: "instant" });
  if (document.body.classList.contains("open")) $("where").focus({ preventScroll: true });
}
function goHome() {
  // YouTube does not allow playing out of sight, so the video waits until you come back.
  clearTimeout(waiting); clearTimeout(skipping); player?.pauseVideo?.(); notice("");
  setPage("home"); renew(); loadVotes(); callSpotlight().catch(() => {}); draw();
}
function openShow(key, how = "push", start) {
  const s = SHOWS[key];
  setPage(key, how);
  if (s === spotlight) { if (show !== spotlight) fillSpotlight(); loadPhotos(); }
  if (s === show && started && !start && !places[key]?.away) { player.playVideo(); return draw(); }
  if (s === countdown) { rankSongs(); window.social?.refresh(); }
  const stopped = !start && placeIn(key);
  if (stopped) return play(byId(stopped.id), "tap", s, stopped.t);
  const first = start && playable(start) ? start : s ? s.items.find(playable) : resume && playable(resume) ? resume : upNext()[0];
  if (!first) return notice("You dropped every video in this show. Open Nonstop to bring some back.");
  play(first, "tap", s);
}
function notice(text) {
  $("notice").textContent = text || ""; $("notice").hidden = !text;
  if (text) openChannel(); // a problem must never hide behind the start screen
}

function draw() {
  const field = asking && typing();
  $("title").textContent = current.title; $("artist").textContent = current.artist;
  const tag = show?.tag?.(current);
  $("show").textContent = tag || ""; $("show").hidden = !tag;
  $("open").disabled = !ready;
  // Someone with a shared link goes straight to that video. Everyone else picks a show.
  const invite = params.has("battle") ? "Take the battle" : params.has("crew") ? "See the crew" : "";
  $("openLabel").textContent = !ready ? "Loading" : invite || (shared ? `Play ${shared.title}` : "Switch on");
  $("first").textContent = invite ? "A friend invited you" : shared ? shared.artist : "";
  document.title = started && page !== "home" ? `${current.title} by ${current.artist} | Nxxtup` : "Nxxtup: nonstop Afrobeats videos";
  $("main").disabled = !ready;
  $("mainLabel").textContent = !ready ? "Loading" : started ? "Next" : "Play";
  $("mainIcon").setAttribute("href", started ? "#i-next" : "#i-play");
  // Votes and sharing belong to a video, so they wait until one is playing.
  document.body.classList.toggle("on", started);
  const vote = votes[current.id];
  $("keep").setAttribute("aria-pressed", vote === "keep");
  $("drop").setAttribute("aria-pressed", vote === "drop");
  $("keepLabel").textContent = vote === "keep" ? "Voted" : "Vote";
  drawQueue(); drawMine(); placeAsk(field);
  document.querySelectorAll("[data-show]").forEach(b => {
    b.disabled = !ready;
  });
  // The other lists stay put, so only mark what is on and what has your vote.
  document.querySelectorAll(".row").forEach(b => {
    b.disabled = !ready;
    b.toggleAttribute("aria-current", started && b.dataset.id === current.id);
  });
  document.querySelectorAll(".heart").forEach(b => {
    const n = counts[b.dataset.id] || 0;
    b.setAttribute("aria-pressed", votes[b.dataset.id] === "keep");
    b.lastChild.textContent = sharing && (n || b.closest(".charted")) ? n : "";
    b.setAttribute("aria-label", `Vote for ${byId(b.dataset.id).title}` + (sharing ? `, ${n} ${n === 1 ? "vote" : "votes"}` : ""));
  });
  const total = Object.values(counts).reduce((a, n) => a + n, 0);
  $("chartnote").textContent = !sharing ? "Our order. Votes are not being counted right now."
    : total ? `${total} ${total === 1 ? "vote" : "votes"} so far`
    : "No votes yet. Tap a heart to start.";
}
function drawQueue() {
  const songs = upNext(), rows = new Map([...$("queue").children].map(li => [li.firstChild.dataset.id, li]));
  if ([...rows.keys()].join() === songs.map(v => v.id).join()) return; // keeps your place in the list
  $("queue").replaceChildren(...songs.map(v => {
    if (rows.has(v.id)) return rows.get(v.id);
    const li = Object.assign(document.createElement("li"), { className: "track" });
    li.append(songButton(v, { queued: true }), heart(v)); return li;
  }));
}
// Songs with your vote that are not in the Top 10, each with its real place, so no vote ever looks lost.
// They sit behind one row under the chart, and social.js opens them in the panel.
function drawMine() {
  const top = new Set(TEN.map(v => v.id)), all = ranking();
  const list = all.filter(id => votes[id] === "keep" && !top.has(id)).map(id => [byId(id), all.indexOf(id) + 1]);
  $("others").hidden = !sharing || !list.length; $("othersCount").textContent = list.length;
  const key = list.map(([v, n]) => v.id + n).join();
  if ($("mine").dataset.key === key) return;
  $("mine").dataset.key = key;
  $("mine").replaceChildren(...list.map(([v, rank]) => {
    const li = Object.assign(document.createElement("li"), { className: "track" });
    li.append(songButton(v, { rank }), heart(v)); return li;
  }));
}
function songButton(v, { why, from, rank, queued } = {}) {
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  const b = el("button", "row", ""), words = el("span", "words", "");
  b.type = "button"; b.title = `Play ${v.title}`; b.dataset.id = v.id;
  if (rank) b.append(el("span", "rank", rank));
  words.append(el("b", "", v.title), el("span", "by", v.artist));
  if (why) words.append(el("span", "why", why));
  b.append(words, el("span", "onnow", "On now"), Object.assign(el("i", "play", ""), { innerHTML: "<i></i><i></i><i></i>" })); b.disabled = !ready;
  b.addEventListener("click", () => { if (queued) skipTo(v); window.sheet?.close(true); play(v, "tap", from); $("queue").scrollTop = 0; scrollTo({ top: 0, behavior: "smooth" }); });
  return b;
}
function heart(v) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "heart"; b.dataset.id = v.id;
  b.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-keep"/></svg><span class="count"></span>';
  b.addEventListener("click", () => setVote(v, votes[v.id] === "keep" ? null : "keep", b.parentElement));
  return b;
}
function drawTen() {
  hideCard(); // it may be sitting in the list that is about to be redrawn
  const field = asking && typing();
  $("ten").replaceChildren(...TEN.map((v, i) => {
    const li = Object.assign(document.createElement("li"), { className: "track" });
    li.append(songButton(v, { from: countdown, rank: i + 1 }), heart(v)); return li;
  }));
  placeAsk(field);
}
function drawShows() {
  drawTen();
  document.querySelector("[data-show=spotlight] span").textContent = SPOT.name;
  $("who").textContent = SPOT.name; $("about").textContent = SPOT.about;
  $("links").replaceChildren(...Object.keys(SERVICES).filter(k => SPOT.links[k]).map(k => {
    const li = document.createElement("li"), a = document.createElement("a");
    a.href = SPOT.links[k]; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = `<svg aria-hidden="true"><use href="#s-${k}"/></svg>${SERVICES[k]}`;
    a.setAttribute("aria-label", `${SPOT.name} on ${SERVICES[k]}, opens a new tab`);
    li.append(a); return li;
  }));
  $("spotlist").replaceChildren(...SPOT.videos.map(byId).filter(Boolean).map(v => {
    const li = document.createElement("li");
    li.append(songButton(v, { from: spotlight })); return li;
  }));
}
// Artists' pictures come straight from Spotify each time. Spotify's rules: whole picture, nothing on
// top, a link back, and no copy kept by us. They also ask for their logo, at 21px or more. Raf wants it
// under each of the three choices, but not under the main picture, where the Spotify button below has it.
// Raf's rule: an artist is only shown with a picture. Spotify misses a request now and then, so keep
// trying, and show the artist (`whole` is their card) once the picture is really here.
function photo(link, artist, whole = link) {
  whole.hidden = true; link.href = artist.links.spotify; link.target = "_blank"; link.rel = "noopener";
  link.className = "photo"; link.setAttribute("aria-label", `${artist.name} on Spotify`);
  link.innerHTML = '<span class="pic"></span><span class="from"><svg aria-hidden="true"><use href="#s-spotify"/></svg>Photo: Spotify</span>';
  const box = link.firstChild;
  (async () => {
    for (let go = 0; go < 7 && box.isConnected; go++) {
      if (go) await new Promise(r => setTimeout(r, 200 * 2 ** go));
      try {
        const { thumbnail_url: url } = await (await fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent(artist.links.spotify))).json();
        if (!url?.startsWith("https://")) continue;
        const img = Object.assign(new Image(), { src: url, alt: artist.name });
        await img.decode();
        box.replaceChildren(img); whole.hidden = false; drawPoll(); return;
      } catch {}
    }
  })();
}
let photographed = "";
function loadPhotos() {
  const who = [SPOT, ...choices].map(a => a.key).join();
  if (who === photographed) return;
  photographed = who;
  photo($("photo"), SPOT);
  document.querySelectorAll("#choices li").forEach((li, i) => photo(li.querySelector("a"), choices[i], li));
}

// ---- Fans pick next week's Spotlight. One pick each, and it can be changed until Sunday night.
async function callSpotlight(options) {
  const res = await fetch("api/spotlight", options);
  if (!res.ok) throw new Error(res.status);
  const data = await res.json(), find = k => window.ARTISTS.find(a => a.key === k);
  const mine = store.get("spotpick", {});
  picks = { week: data.week, counts: data.counts, mine: mine.week === data.week ? mine.artist : "" };
  const next = data.choices.map(find).filter(Boolean), artist = find(data.artist) || SPOT;
  if (artist !== SPOT || next.map(a => a.key).join() !== choices.map(a => a.key).join()) {
    SPOT = artist; choices = next;
    // Never swap the running order under someone who is watching it.
    if (show !== spotlight) fillSpotlight(); else spotlight.items = [...new Set([...spotlight.items, ...choices.map(a => byId(a.videos[0])).filter(Boolean)])];
    drawShows(); drawChoices(); draw();
    if (page === "spotlight") loadPhotos();
  }
  drawPoll();
}
function drawChoices() {
  $("choices").replaceChildren(...choices.map(a => {
    const li = document.createElement("li"), el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
    const words = el("div", "", ""), acts = el("div", "cardacts", ""), hear = el("button", "", ""), vote = el("button", "pick", "");
    const link = el("a", "photo", ""); li.hidden = true;
    words.append(el("h3", "", a.name), el("p", "", a.line), el("p", "tally", ""));
    hear.type = vote.type = "button"; vote.dataset.key = a.key;
    hear.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-play"/></svg>Hear it';
    hear.setAttribute("aria-label", `Hear ${a.name}`);
    hear.addEventListener("click", () => { play(byId(a.videos[0]), "tap", spotlight); scrollTo({ top: 0, behavior: "smooth" }); });
    vote.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-keep"/></svg><span></span>';
    vote.addEventListener("click", () => pickNext(a));
    acts.append(vote, hear); li.append(link, words, acts); return li;
  }));
}
function drawPoll() {
  $("poll").hidden = document.querySelectorAll("#choices li:not([hidden])").length < 2; // nothing to choose between
  document.querySelectorAll("#choices li").forEach((li, i) => {
    const a = choices[i], mine = picks.mine === a.key, n = picks.counts[a.key] || 0, b = li.querySelector(".pick");
    b.setAttribute("aria-pressed", mine); b.lastChild.textContent = mine ? "Your pick" : "Pick";
    b.setAttribute("aria-label", mine ? `${a.name} is your pick` : `Pick ${a.name} for next week`);
    li.querySelector(".tally").textContent = `${n} ${n === 1 ? "vote" : "votes"}`;
  });
}
async function pickNext(a) {
  if (picks.mine === a.key) return;
  try {
    const before = picks.week;
    store.set("spotpick", { week: before, artist: a.key });
    await callSpotlight({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ artist: a.key, voter }) });
    $("picked").textContent = `You picked ${a.name}.`;
  } catch {
    store.set("spotpick", { week: picks.week, artist: picks.mine });
    $("picked").textContent = "Your pick did not go through. Try again.";
  }
}
// ---- The bars on the song that is on. YouTube does not let a page hear the sound, so they follow the
// video's own clock: they move only while it moves, and drop when it pauses, loads or shows an advert.
// The same moment of a song always gives the same shape. They jump up fast and fall slowly, like a meter.
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const levels = [.2, .2, .2];
let clock = 0, clockAt = 0, barsOn = 0, frameAt = 0;
const wobble = (seed, x) => { // smooth and uneven, never repeating on a beat
  const at = n => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n = Math.floor(x), f = x - n;
  return at(n) + (at(n + 1) - at(n)) * f * f * (3 - 2 * f);
};
function moveBars() {
  if (barsOn) return;
  clockAt = 0; clock = player.getCurrentTime(); frameAt = performance.now();
  barsOn = requestAnimationFrame(function step(now) {
    const t = player.getCurrentTime(), playing = player.getPlayerState() === YT.PlayerState.PLAYING;
    if (t !== clock) { clock = t; clockAt = now; }
    const gap = Math.max(0, now - frameAt); frameAt = now; // so slow screens move at the same speed
    const since = now - clockAt, moving = playing && clockAt && since < 700;
    const seed = [...current.id].reduce((n, c) => n * 31 + c.charCodeAt(0) & 65535, 7) / 100;
    levels.forEach((was, i) => {
      const at = clock + since / 1000, speed = [2.6, 4.1, 5.7][i];
      const goal = !moving ? .2 : calm.matches ? [.55, 1, .75][i]
        : .2 + .8 * (.65 * wobble(seed + i, at * speed) + .35 * wobble(seed + i + 9, at * speed * 2.3)) ** 1.3;
      levels[i] += (goal - was) * (1 - Math.exp(-gap / (goal > was ? 28 : 110)));
    });
    document.querySelectorAll(".row[aria-current] .play i").forEach((bar, i) => { bar.style.transform = `scaleY(${levels[i % 3].toFixed(3)})`; });
    // Rest once everything has settled. Playing again starts it.
    barsOn = playing || levels.some(l => l > .21) ? requestAnimationFrame(step) : 0;
  });
}

function drawPicks() {
  $("pickday").textContent = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  $("picks").replaceChildren(...PICKS.filter(p => byId(p.id)).map(p => {
    const el = Object.assign(document.createElement("article"), { className: "track" });
    el.append(songButton(byId(p.id), { why: p.why, from: three }), heart(byId(p.id))); return el;
  }));
}

// `at` is the second to carry on from.
function play(v, how, from = show, at = 0) {
  if (!show) resume = current;
  const ended = how === "auto" && show && !from?.items.includes(v) ? show : null;
  show = from?.items.includes(v) ? from : null;
  if (show && v === resume) { resume = null; stoppedAt("channel", null); } // seen in a show, so Nonstop moves on to a new one
  if (ended) stoppedAt(keyOf(ended), null);
  if ($("after").contains($("card"))) hideCard(); // it was about the song before
  current = v; started = true; showing = false; startedAt = at; heard.set(v, ++plays); advancing = how === "auto";
  setPage(keyOf(show), "replace");
  if (ended) $("said").textContent = "Now playing Nonstop.";
  notice("");
  clearTimeout(waiting); clearTimeout(skipping);
  watching(false); playedFor = 0;
  if (at > 5) player.loadVideoById(v.id, at - 2); else player.loadVideoById(v.id);
  // If nothing has started after a while, the browser is waiting for a tap.
  waiting = setTimeout(() => {
    const s = player.getPlayerState();
    if (s !== YT.PlayerState.PLAYING && s !== YT.PlayerState.BUFFERING) askForTap("did not start");
  }, 8000);
  draw();
}
function next(how) {
  if (page === "home") return;
  const v = following();
  if (v) return play(v, how);
  if (how === "auto" && playable(current)) return play(current, how);
  notice("Nothing left to play. Reload the page.");
}
// YouTube can report an end twice, or late for the video before. Acting on those would skip a
// song that Up next had promised, so an end only counts once the current video has played through.
function ended() {
  if (!showing || page === "home") return;
  if (player.getDuration() - player.getCurrentTime() < 3) return next("auto");
  const was = current;
  clearTimeout(skipping);
  skipping = setTimeout(() => { if (current === was && player.getPlayerState() === YT.PlayerState.ENDED) next("auto"); }, 2500);
}
// ---- Watched means half a minute of real playing, so a skipped song never counts. Pauses don't add up.
// Our own clock does the counting. It adds one to the song's total and sends nothing about the fan.
const WATCHED = 30000;
let playedFor = 0, playingSince = 0, watchTimer = 0;
function watching(on) {
  clearTimeout(watchTimer);
  if (playingSince) playedFor += Date.now() - playingSince;
  playingSince = on ? Date.now() : 0;
  if (!on || playedFor === Infinity) return;
  const id = current.id;
  watchTimer = setTimeout(() => {
    playedFor = Infinity; // once for each time it plays
    if (!quiet && !params.has("check") && !navigator.webdriver) fetch("api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ watched: id }) }).catch(() => {});
  }, Math.max(0, WATCHED - playedFor));
}
function askForTap(why) {
  clearTimeout(waiting); draw();
  notice("Press play on the video to carry on.");
  if (started) record(why);
}

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player("player", {
    width: "100%", height: "100%", videoId: current.id,
    playerVars: { playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady() {
        ready = true; if (quiet) player.mute(); draw();
        // Coming back from your own page, the TV is already on.
        try { if (sessionStorage.getItem("nxtup.on") && !location.search) openChannel(); sessionStorage.removeItem("nxtup.on"); } catch {}
      },
      onStateChange({ data }) {
        watching(data === YT.PlayerState.PLAYING && page !== "home");
        if (data === YT.PlayerState.PLAYING) {
          if (page === "home") return player.pauseVideo();
          clearTimeout(waiting); notice(""); errorsInRow = 0;
          const first = !started, fresh = !showing;
          started = showing = true;
          if (fresh) begun();
          if (first) heard.set(current, ++plays);
          if (first || lastLogged !== current.id) record(first ? "started by tap" : advancing ? "auto" : "tap", true);
          advancing = false;
          keepAwake(); draw(); moveBars();
        }
        if (data === YT.PlayerState.PAUSED) { savePlace(); sync(); }
        if (data === YT.PlayerState.PAUSED && left && Date.now() - left < 2000) cutOff = true;
        if (data === YT.PlayerState.ENDED) ended();
      },
      onError({ data }) {
        clearTimeout(waiting);
        record("skipped, error " + data);
        if (data === 153) return notice("YouTube will not play here. Try another browser.");
        broken.add(current.id);
        if (++errorsInRow >= 5) return notice("Videos are not loading. Check your connection, then reload.");
        notice(`${current.title} can't play. Skipping.`);
        if (!started) { current = upNext()[0] || current; player.cueVideoById(current.id); return draw(); }
        draw();
        clearTimeout(skipping); skipping = setTimeout(() => next("auto"), 1200);
      },
      onAutoplayBlocked() { askForTap("blocked by browser"); }
    }
  });
};

// ---- Carrying on. Coming back plays from the song and the moment where this fan stopped, in every show.
// It is kept in this browser. Once they have signed up, it is kept with their profile too, so it works on
// all their devices. `unsent` is what the server has not been told yet.
const unsent = store.get("unsent", { seen: [], shows: [] });
let returning = false, sending = null, startedAt = 0; // `startedAt`: the player can still report the song before
function stoppedAt(key, v, t = 0) {
  places[key] = { ...(v && { id: v.id, t }), at: Date.now() };
  if (!unsent.shows.includes(key)) unsent.shows.push(key);
  store.set("places", places); store.set("unsent", unsent);
}
function savePlace() {
  if (!showing || returning || !player.getDuration()) return;
  const t = Math.floor(player.getCurrentTime()), key = keyOf(show);
  if (places[key]?.id === current.id && places[key].t === t) return; // paused since, so another device may know better
  if (player.getDuration() - t >= 10) return stoppedAt(key, current, t);
  const v = following(); // as good as finished, so next time starts with the one after
  stoppedAt(key, !show || show.items.includes(v) ? v : null);
}
function begun() {
  const id = current.id;
  for (const list of [seen, unsent.seen]) { if (list.includes(id)) list.splice(list.indexOf(id), 1); list.push(id); }
  store.set("seen", seen); stoppedAt(keyOf(show), current, startedAt); sync();
}
// Shows change, so a place in one lasts a week. Nonstop has no end to miss.
function placeIn(key) {
  const p = places[key], v = byId(p?.id), s = SHOWS[key];
  return v && playable(v) && (!s || s.items.includes(v) && Date.now() - p.at < 7 * 864e5) ? p : null;
}
function sync() {
  const me = quiet ? {} : thisDevice();
  if (!me.device) return Promise.resolve();
  if (sending) return sending;
  const now = Date.now(), told = { seen: unsent.seen, shows: unsent.shows };
  unsent.seen = []; unsent.shows = [];
  const body = { voter, ...me, seen: told.seen, places: Object.fromEntries(told.shows.map(k => [k, { id: places[k]?.id, t: places[k]?.t, ago: (now - (places[k]?.at || now)) / 1000 }])) };
  return sending = fetch("api/place", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(r => r.ok ? r.json() : Promise.reject()).then(data => {
      if (data.out) return signOut();
      store.set("unsent", unsent);
      for (const p of data.places) {
        const at = Date.now() - p.ago * 1000, mine = places[p.show];
        if (unsent.shows.includes(p.show) || at < (mine?.at || 0) + 3000) continue;
        places[p.show] = { ...(p.id && { id: p.id, t: p.t }), at, away: true }; // from another device
      }
      store.set("places", places);
      const all = [...data.seen.filter(id => byId(id) && !unsent.seen.includes(id)), ...unsent.seen];
      const news = all.some(id => !seen.includes(id));
      seen.splice(0, seen.length, ...all); store.set("seen", seen);
      heard.clear(); seen.forEach(id => heard.set(byId(id), ++plays));
      if (news) queue = queue.filter(v => !heard.has(v));
      if (!started) settle(); else if (news) draw();
    }).catch(() => { // keep it for next time
      unsent.seen = [...told.seen.filter(id => !unsent.seen.includes(id)), ...unsent.seen];
      unsent.shows = [...new Set([...told.shows, ...unsent.shows])];
      store.set("unsent", unsent);
    }).finally(() => { sending = null; });
}
// Nothing has played here yet, so begin with what the other device was on, or a song that is new to them.
function settle() {
  if (shared) return draw();
  const p = placeIn("channel");
  current = p ? byId(p.id) : heard.has(current) ? ALL.find(v => playable(v) && !heard.has(v)) || upNext()[0] || current : current;
  resume = current; order = around(current); queue = [];
  if (ready) player.cueVideoById(current.id);
  draw();
}
// Back in the app with a show open, after watching more on another device.
function arrive(going) {
  const p = page !== "home" && places[page]?.away && placeIn(page);
  if (!p || (!going && player.getPlayerState() === YT.PlayerState.PLAYING)) return;
  delete p.away;
  if (going) return play(byId(p.id), "tap", SHOWS[page], p.t);
  current = byId(p.id); if (!show) resume = current; showing = false; startedAt = p.t;
  player.cueVideoById(current.id, p.t); draw();
}
setInterval(() => { if (!returning && player?.getPlayerState?.() === YT.PlayerState.PLAYING) savePlace(); }, 5000);
setInterval(() => { if (player?.getPlayerState?.() === YT.PlayerState.PLAYING) sync(); }, 60000);
addEventListener("pagehide", () => { if (player?.getPlayerState) savePlace(); sync(); });

// ---- Phones stop the video when you leave for another app. It carries on when you come back,
// but only if leaving is what stopped it.
let left = 0, cutOff = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { savePlace(); sync(); left = player?.getPlayerState?.() === YT.PlayerState.PLAYING ? Date.now() : 0; cutOff = false; return; }
  const going = left && page !== "home" && cutOff;
  returning = true; sync().then(() => { returning = false; arrive(going); });
  if (left && page !== "home" && (cutOff || Date.now() - left < 2000)) setTimeout(() => {
    if (!document.hidden && page !== "home" && player.getPlayerState() === YT.PlayerState.PAUSED) player.playVideo();
  }, 300);
  left = 0;
});

// ---- Keep the screen on while watching
let lock;
async function keepAwake() {
  if (lock && !lock.released) return;
  try { lock = await navigator.wakeLock?.request("screen"); } catch {}
}

// ---- Shared votes. Hearts count for one week. Dropping a video only changes your own channel.
let sharing = false, counts = {}, inOrder = window.TOP10;
let voter = store.get("voter", null);
if (!voter) {
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, "0")).join("");
  voter = hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-"); store.set("voter", voter);
}
// The server knows which songs have this fan's vote. Every heart on every page and in every open tab
// follows that one answer, so they can't disagree. Songs dropped here stay dropped.
let voting = 0, changes = 0, version = "";
async function callVotes(body) {
  const mark = changes, was = store.get("was", null); // this fan's code from the old address, see move.js
  const res = await fetch("api/votes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voter, ...thisDevice(), ...(was && { was }), ...body }) });
  if (!res.ok) throw new Error(res.status);
  if (was) store.drop("was");
  const data = await res.json();
  if (data.out) { signOut(); return false; }
  if (data.known && !store.get("fan", false) && !store.get("name", "") && !store.get("linked", false)) { store.set("linked", true); sync(); }
  version ||= data.version; if (data.version !== version) outdated = true;
  if (mark !== changes || (voting && !body)) return false; // a vote made since then has a newer answer on its way
  const mine = data.mine.filter(id => votes[id] !== "drop");
  const had = JSON.stringify(Object.keys(votes).filter(id => votes[id] === "keep").sort()), has = JSON.stringify(mine.sort());
  if (had !== has) {
    for (const id in votes) if (votes[id] === "keep") delete votes[id];
    for (const id of mine) votes[id] = "keep";
    store.set("votes", votes);
  }
  if (store.get("week", null) !== data.week) store.set("week", data.week);
  sharing = true; counts = data.counts; inOrder = data.order;
  return true;
}
async function loadVotes() {
  const before = inOrder.join();
  try { if (!await callVotes()) return; } catch { return; } // without it, our own order stays
  // The chart waits while someone is looking at the card in it.
  if ((inOrder.join() !== before || TEN.map(v => v.id).join() !== ranking().slice(0, 10).join()) && !$("ten").contains($("card"))) rankSongs();
  draw();
}
// Links to our own pages stay inside the app, where there are no tabs.
if (navigator.standalone || matchMedia("(display-mode: standalone)").matches) document.querySelectorAll('a[target="_blank"][href^="privacy"]').forEach(a => a.removeAttribute("target"));
// Just added to a home screen: the code came across in a cookie (move.js), the name has to be asked for.
if (store.get("arrived", false)) fetch("api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "me", voter, ...thisDevice() }) })
  .then(r => r.ok ? r.json() : Promise.reject()).then(me => { if (me.out) return signOut(); if (me.name && !store.get("name", "")) store.set("name", me.name); store.drop("arrived"); }).catch(() => {});
// Another tab voted, picked an artist or moved in a profile.
function readAgain() {
  const saved = store.get("votes", {});
  for (const id in votes) delete votes[id];
  Object.assign(votes, saved); voter = store.get("voter", voter);
  const pick = store.get("spotpick", {}); if (picks.week) { picks.mine = pick.week === picks.week ? pick.artist : ""; drawPoll(); }
  draw();
}
addEventListener("storage", e => {
  if (["nxtup.votes", "nxtup.voter", "nxtup.spotpick"].includes(e.key)) readAgain();
  if (e.key === "nxtup.voted") loadVotes(); // set once the server has it, so the numbers are ready
});
addEventListener("pageshow", e => { if (e.persisted) { readAgain(); loadVotes(); } });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { loadVotes().then(renew); if (page === "spotlight") callSpotlight().catch(() => {}); } });
setInterval(() => { if (!document.hidden && !voting) loadVotes().then(renew); }, 90000);

// ---- A tab left open picks up a new version by itself, or the new day's picks, but only on the page with
// the boxes, where nothing is playing. It comes back switched on.
let outdated = false;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }), openedOn = today();
function renew() {
  if ((!outdated && today() === openedOn) || page !== "home" || voting) return;
  try { if (document.body.classList.contains("open")) sessionStorage.setItem("nxtup.on", 1); } catch { return; }
  location.replace(location.pathname);
}

// The server puts the songs in order, so the chart, battles and badges always agree.
const ranking = () => inOrder.filter(byId);
function rankSongs() {
  TEN = ranking().slice(0, 10).map(byId);
  // While the countdown is on, what has played stays put and the rest follows the new order.
  const played = show === countdown ? countdown.items.slice(0, countdown.items.indexOf(current) + 1) : [];
  countdown.items = [...played, ...[...TEN].reverse().filter(v => !played.includes(v))];
  slide(drawTen);
}
// Redraws the chart, then lets every song that moved slide from its old place to its new one.
function slide(redraw) {
  const rows = () => new Map([...$("ten").children].map(li => [li.querySelector(".row").dataset.id, li]));
  const top = li => li.getBoundingClientRect().top + scrollY;
  const from = new Map([...rows()].map(([id, li]) => [id, top(li)])), held = $("ten").contains(document.activeElement) && document.activeElement;
  redraw();
  const now = rows();
  if (held) now.get(held.dataset.id)?.querySelector(held.matches(".heart") ? ".heart" : ".row").focus({ preventScroll: true });
  if (page !== "countdown" || calm.matches) return;
  for (const [id, li] of now) {
    const by = from.has(id) ? from.get(id) - top(li) : 0;
    if (Math.abs(by) > 1) {
      li.style.zIndex = by > 0 ? 1 : 0; // the climber passes over the rest
      li.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.2,.8,.2,1)" });
    } else if (!from.has(id)) li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 550 });
  }
}
async function setVote(v, kind, row) {
  if (kind === "keep" && askFirst(v, row)) return;
  if (asking) stopAsking();
  const before = votes[v.id], on = kind === "keep", inChart = row?.closest(".charted");
  if (kind) votes[v.id] = kind; else delete votes[v.id];
  store.set("votes", votes); draw(); hideCard();
  if (!sharing || on === (before === "keep")) return;
  voting++; changes++;
  try {
    const newest = await callVotes({ id: v.id, on });
    // The chart moves first, so the list, the number under the video and the card always agree.
    store.set("voted", Date.now());
    if (newest) {
      rankSongs(); draw();
      if (on && (v === current || inChart)) showCard(v, row && document.querySelector(`#ten .row[data-id="${v.id}"]`)?.parentElement);
      else if (welcome) { $("said").textContent = welcome; welcome = ""; }
      if (page === "countdown") window.social?.refresh();
    }
  } catch {
    if (before) votes[v.id] = before; else delete votes[v.id];
    store.set("votes", votes);
    $("said").textContent = "Your vote did not go through. Try again.";
  }
  voting--; draw();
}

// ---- Sharing. The device's own share menu comes first, with the picture if it takes one. Browsers
// without a menu get WhatsApp, X and a link. Those two only accept words and a link from a web page.
async function shareIt(button, text, url, file) {
  const open = button.parentElement.querySelector(".places");
  if (open) { open.remove(); button.setAttribute("aria-expanded", "false"); return; }
  if (navigator.share) {
    const all = { text: `${text} ${url}`, files: [file] };
    try { return await navigator.share(file && navigator.canShare?.(all) ? all : { text, url }); }
    catch (e) { if (e.name === "AbortError") return; } // closed on purpose. Anything else tries the list below
  }
  const list = Object.assign(document.createElement("div"), { className: "places" });
  const place = (name, icon, href) => {
    const a = Object.assign(document.createElement("a"), { href, target: "_blank", rel: "noopener" });
    a.innerHTML = `<svg aria-hidden="true"><use href="#s-${icon}"/></svg>${name}`; return a;
  };
  const copy = Object.assign(document.createElement("button"), { type: "button" });
  copy.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg><span role="status">Copy link</span>';
  copy.addEventListener("click", async () => {
    const said = copy.querySelector("span");
    try { await navigator.clipboard.writeText(url); said.textContent = "Copied"; } catch { said.textContent = url; }
  });
  const sent = encodeURIComponent;
  list.append(place("WhatsApp", "whatsapp", `https://wa.me/?text=${sent(text + " " + url)}`), place("X", "x", `https://x.com/intent/post?text=${sent(text)}&url=${sent(url)}`));
  if (button !== $("cardShare")) list.append(copy); // the vote card already has its own copy button
  button.setAttribute("aria-expanded", "true"); button.parentElement.append(list);
}

// ---- "I voted": a picture and a link to send to friends, once the vote is really counted
let voted = null;
const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 });
function hideCard() { $("card").hidden = true; $("after").append($("card")); }
async function showCard(v, row) {
  if (page === "home") return;
  const place = ranking().indexOf(v.id) + 1, inTen = place > 0 && place <= 10;
  voted = v;
  $("cardTitle").textContent = `You voted for ${v.title}`;
  $("cardRank").textContent = inTen ? `Now No.\u00a0${place}` : "Not in the Top 10 yet";
  $("art").alt = `Picture that says: I voted for ${v.title} by ${v.artist}`;
  $("card").querySelector(".places")?.remove();
  hideCard();
  $("joined").textContent = welcome; $("joined").hidden = !welcome; welcome = "";
  (row?.isConnected ? row : $("after")).append($("card"));
  await paintVote(v, inTen ? place : 0);
  $("art").src = canvas.toDataURL();
  $("card").hidden = false;
}
// Each song keeps one pair of colours, worked out from its id: the card, then the number. The site itself stays yellow and black.
const PAIRS = [["#f7b500", "#ff5f3d"], ["#ff8fc7", "#f7b500"], ["#2fc774", "#fff3d6"], ["#ff5f3d", "#ffc9e2"], ["#79aaff", "#f7b500"]];
const pairOf = v => PAIRS[[...v.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % PAIRS.length];
// 1080 by 1920 for a Story. Every word sits in the middle 1080 by 1350, so a chat that crops the picture still shows them all.
async function paintVote(v, place) {
  try { await Promise.all([700, 900].map(w => document.fonts.load(`${w} 50px Archivo`))); } catch {}
  const c = canvas.getContext("2d"), W = 1080, H = 1920, M = 84, WIDE = W - 2 * M, [card, big] = pairOf(v);
  const font = (weight, size, tight) => {
    c.font = `${weight} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`;
    if ("letterSpacing" in c) c.letterSpacing = tight * size + "px";
  };
  const wide = s => c.measureText(s).width;
  const wrap = s => s.split(" ").reduce((lines, word) => {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && wide(longer) > WIDE) lines.push(word); else lines[lines.length - 1] = longer;
    return lines;
  }, [""]);
  if ("fontStretch" in c) c.fontStretch = "expanded";
  c.textBaseline = "alphabetic"; c.textAlign = "left";
  c.fillStyle = card; c.fillRect(0, 0, W, H);

  // The number, centred and big enough to run off both sides. Outside the Top 10 it is the fan's own +1.
  const number = place ? String(place) : "+1", long = number.length > 1;
  font(900, long ? 1180 : 1560, -.06);
  const ink = c.measureText(number), left = -ink.actualBoundingBoxLeft, across = ink.actualBoundingBoxRight - left;
  c.fillStyle = big;
  c.fillText(number, (W - across) / 2 - left, long ? 425 + ink.actualBoundingBoxAscent : 1535 - ink.actualBoundingBoxDescent);

  c.fillStyle = "#15120c";
  font(900, 66, -.04); c.fillText(place ? "I voted it to No." : "I voted", M, 360);
  let size = 212, title;
  do { size -= 2; font(900, size, -.05); title = wrap(v.title); }
  while (size > 60 && (title.length > 3 || title.some(l => wide(l) > WIDE) || (title.length - 1) * size * .9 + size * .74 > 330));
  const foot = Math.min(1406, 1434 - c.measureText(title.at(-1)).actualBoundingBoxDescent); // a g or y must not touch the artist
  title.forEach((l, i) => c.fillText(l, M - size * .05, foot - (title.length - 1 - i) * size * .9));
  let small = 49;
  do font(700, --small, -.01); while (small > 28 && wide(v.artist) > WIDE);
  c.fillText(v.artist, M, 1482, WIDE);
  await paintLogo(c, "black", W - M, 1606, 60);
}
// The logo, with its bottom right corner at x, y
async function paintLogo(c, colour, x, y, height) {
  const logo = Object.assign(new Image(), { src: `logo-${colour}.svg` });
  try { await logo.decode(); } catch { return; }
  const width = height * logo.naturalWidth / logo.naturalHeight;
  c.drawImage(logo, x - width, y - height, width, height);
}
// The "I called it" card
async function paintBadge(v, on) {
  try { await Promise.all([document.fonts.load("900 200px Archivo"), document.fonts.load("600 50px Archivo")]); } catch {}
  const c = on.getContext("2d"), W = 1080, H = 1350, M = 80, Y = "#f7b500", K = "#15120c";
  const font = (weight, size) => { c.font = `${weight} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`; };
  const text = (s, x, y, weight, size, color, tight = 0) => {
    font(weight, size); c.fillStyle = color; if ("letterSpacing" in c) c.letterSpacing = tight * size + "px"; c.fillText(s, x, y);
  };
  const wrap = (s, weight, size, tight) => {
    font(weight, size); if ("letterSpacing" in c) c.letterSpacing = tight * size + "px";
    const lines = [""];
    for (const word of s.split(" ")) {
      const longer = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && c.measureText(longer).width > W - 2 * M) lines.push(word); else lines[lines.length - 1] = longer;
    }
    return lines;
  };
  const fits = lines => lines.every(l => c.measureText(l).width <= W - 2 * M);
  if ("fontStretch" in c) c.fontStretch = "expanded";
  c.textBaseline = "alphabetic";
  c.fillStyle = Y; c.fillRect(0, 0, W, H);
  c.fillStyle = K; c.fillRect(0, H - 170, W, 170);
  text("I called it", M, 165, 800, 64, K, -.02);
  let size = 230, lines;
  do { size -= 8; lines = wrap(v.title, 900, size, -.04); } while (size > 70 && (lines.length > 3 || !fits(lines) || lines.length * size > 560));
  let y = 215 + size * .78;
  for (const l of lines) { text(l, M, y, 900, size, K, -.04); y += size * .94; }
  let small = 60, by;
  do { small -= 3; by = wrap(v.artist, 700, small, -.01); } while (small > 34 && by.length > 2);
  y += small * 1.2 - size * .7;
  for (const l of by) { text(l, M, y, 700, small, K, -.01); y += small * 1.2; }
  const badge = Object.assign(new Image(), { src: "badge-black.webp" });
  try { await badge.decode(); c.drawImage(badge, W - M - 310, 800, 350, 350); } catch {}
  text("My vote came before", M, H - 308, 700, 42, K); text("it reached the Top 10", M, H - 255, 700, 42, K);
  text(location.host, M, H - 75, 600, 38, "#fffaf0");
  await paintLogo(c, "yellow", W - M, H - 70, 62);
}
// Links go through /s/, so the preview in a chat app names the song. See api/link.js.
const songUrl = (v, voted) => `${location.origin}/s/${v.id}${voted ? "?vote" : ""}`;
const cardUrl = () => songUrl(voted, true);
const picture = () => new Promise(done => canvas.toBlob(b => done(new File([b], "i-voted.png", { type: "image/png" })), "image/png"));
$("cardShare").addEventListener("click", async () => {
  shareIt($("cardShare"), `I voted for ${voted.title} by ${voted.artist}. Who gets yours?`, cardUrl(), await picture());
});
function saveFile(file) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("cardSave").addEventListener("click", async () => saveFile(await picture()));
$("cardLink").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(cardUrl()); $("said").textContent = "Link copied."; } catch { $("said").textContent = cardUrl(); }
});
$("cardClose").addEventListener("click", hideCard);

// ---- Name and email: asked before a vote, never at the door, until this fan has added them. Skipping
// always votes, because agreeing to emails has to be a free choice. It rests the question for a week.
const askBox = $("ask"); // kept here, because a redraw can lift it off the page for a moment
let asking = null, asked = false, welcome = "";
const typing = () => askBox.contains(document.activeElement) ? document.activeElement : null;
function askFirst(v, row) {
  if (!sharing || asked || store.get("fan", false) || Date.now() - store.get("notnow", 0) < 7 * 864e5) return false;
  if (asking?.v === v) { stopAsking(); return true; } // a second tap on the same heart changes your mind
  hideCard();
  asking = { v, list: row?.parentElement };
  $("joinTitle").textContent = `Vote for ${v.title}`;
  $("joinName").value ||= store.get("name", "");
  $("joinError").textContent = "";
  askBox.hidden = false; placeAsk();
  $("joinTitle").focus({ preventScroll: true });
  askBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
  return true;
}
const askedRow = () => asking.list?.querySelector(`.row[data-id="${asking.v.id}"]`)?.parentElement;
// The lists redraw when a song ends. The question stays with its song, or moves under the video if that song has left.
function placeAsk(field) {
  if (!asking) return;
  const place = askedRow() || $("after");
  if (askBox.parentElement !== place || !askBox.isConnected) place.append(askBox);
  if (field && field !== document.activeElement) field.focus({ preventScroll: true });
}
function stopAsking() { asking = null; askBox.hidden = true; $("after").prepend(askBox); }
function voteNow() {
  const { v } = asking, row = askedRow();
  asked = true; stopAsking();
  (row?.querySelector(".heart") || $("keep")).focus({ preventScroll: true });
  setVote(v, "keep", row);
}
askBox.addEventListener("keydown", e => { if (e.key === "Escape") stopAsking(); });
const sendFan = body => fetch("api/fans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voter, ...body }) });
$("joinSkip").addEventListener("click", () => { store.set("notnow", Date.now()); voteNow(); });
$("join").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("joinName").value.trim(), email = $("joinEmail"), go = $("join").querySelector("[type=submit]");
  const say = wrong => {
    for (const id of ["joinName", "joinEmail", "joinYes"]) $(id).toggleAttribute("aria-invalid", wrong?.[0] === id);
    $("joinError").textContent = wrong ? wrong[1] : "";
    if (wrong?.[0]) $(wrong[0]).focus();
    return !!wrong;
  };
  if (go.disabled || say(!name ? ["joinName", "Add your first name, or skip."]
    : !email.value.trim() || !email.checkValidity() ? ["joinEmail", "Check your email address. It should look like name@example.com."]
    : !$("joinYes").checked ? ["joinYes", "Tick the box if you want the emails, or skip."] : null)) return;
  go.disabled = true;
  try {
    const res = await sendFan({ name, email: email.value.trim(), yes: true });
    if (!res.ok) {
      const { error, field } = await res.json().catch(() => ({}));
      return say([{ name: "joinName", email: "joinEmail", yes: "joinYes" }[field], error || "That did not go through. Try again."]);
    }
    store.set("fan", true);
    $("join").reset();
    // The same name is used on their page and in battles, so they never type it twice.
    if (!store.get("name", "")) {
      const first = name.slice(0, 20).trim(); store.set("name", first);
      fetch("api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "profile", name: first, voter }) }).catch(() => {});
    }
    welcome = `You're in, ${name}. Emails start soon.`;
    if (asking) voteNow();
  } catch { say([null, "That did not go through. Try again."]); } finally { go.disabled = false; }
});

// ---- Votes and sharing
function vote(kind) {
  const same = votes[current.id] === kind;
  setVote(current, same ? null : kind);
  if (kind === "drop" && !same) {
    const v = current, gone = v.title;
    next("tap");
    $("said").textContent = `${gone} dropped from your channel. `;
    const undo = document.createElement("button");
    undo.type = "button"; undo.className = "undo";
    undo.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-undo"/></svg>Undo';
    undo.addEventListener("click", () => { delete votes[v.id]; store.set("votes", votes); $("said").textContent = `${gone} is back.`; draw(); });
    $("said").append(undo);
  } else $("said").textContent = same ? "Vote removed." : sharing ? "" : `You voted for ${current.title}.`;
  draw();
}
$("keep").addEventListener("click", () => vote("keep"));
$("drop").addEventListener("click", () => vote("drop"));
function start() {
  // Like an old TV: a bright line across the black, then the picture opens out from it.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Adds one to the day's total. It sends nothing about the fan, and does nothing if they said no.
  if (!quiet && !params.has("check") && !navigator.webdriver) fetch("api/visit", { method: "POST" }).catch(() => {});
  if (still || document.body.classList.contains("open")) openChannel();
  else { document.body.classList.add("warming"); setTimeout(openChannel, 260); }
  if (params.has("battle") || params.has("crew")) return openShow("countdown");
  if (!shared) return;
  // A friend's vote opens on the chart, where you can vote too. Any other shared link just plays.
  const voted = params.has("vote");
  openShow(voted && TEN.includes(shared) ? "countdown" : "channel", "push", shared);
  if (voted) $("said").textContent = "Your friend voted for this one.";
}
$("open").addEventListener("click", start);
$("main").addEventListener("click", () => next("tap"));
$("share").addEventListener("click", () => shareIt($("share"), `${current.title} by ${current.artist}`, songUrl(current)));

// ---- Phone check: hidden unless the address ends in ?check
$("phonecheck").hidden = !params.has("check");
const log = []; let run = 0, best = 0, lastLogged = null;
function record(what, playing) {
  if (playing) {
    lastLogged = current.id;
    const sound = !player.isMuted() && player.getVolume() > 0;
    if (what === "auto" || what === "tap" || what === "started by tap") run = sound ? run + 1 : 0;
    what += sound ? ", sound on" : ", muted";
  } else if (!what.startsWith("skipped")) run = 0; // a broken video is not the phone's fault
  best = Math.max(best, run);
  log.push(`${new Date().toLocaleTimeString("en-GB")}  ${current.title}: ${what}`);
  $("score").textContent = `${Math.min(best, 10)} of 10 in a row`;
  $("log").textContent = log.slice(-30).join("\n");
}
$("copy").addEventListener("click", async () => {
  const text = `Nxxtup phone check\n${navigator.userAgent}\nBest run: ${best}\n${log.join("\n")}`;
  try { await navigator.clipboard.writeText(text); $("copyLabel").textContent = "Copied"; }
  catch { $("copyLabel").textContent = "Copy failed. Take a screenshot instead."; }
});
document.querySelectorAll("[data-show]").forEach(b => b.addEventListener("click", () => openShow(b.dataset.show)));
// After a mouse or finger press, let go of the button. Otherwise the space bar would press it again
// instead of leaving the video alone, and the focus ring would hang around.
document.addEventListener("click", e => { if (e.detail) e.target.closest("button")?.blur(); });
$("back").addEventListener("click", () => history.back());
document.querySelector(".logo").addEventListener("click", e => { e.preventDefault(); if (page !== "home") history.back(); });
addEventListener("popstate", e => e.state?.page && e.state.page !== "home" ? openShow(e.state.page, null) : goHome());
history.replaceState({ page: "home" }, "", location.pathname + location.search);

drawPicks(); drawShows(); draw(); loadVotes(); sync(); callSpotlight().catch(() => {});
const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
api.onerror = () => notice("YouTube did not load. Check your connection, then reload.");
document.head.append(api);
