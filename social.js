"use strict";
// Friend battles, crews and the "I called it" badge, under the video on the Top 10 page.
// The server does the scoring and decides who may see what. This only draws it.
(() => {
  const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
  const p = (text, cls) => make("p", cls, text);
  const button = (text, act, { main, ic, on } = {}) => {
    const b = make("button", main ? "main" : "");
    b.type = "button"; if (ic) b.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${ic}"/></svg>`;
    b.append(make("span", "", text)); b.addEventListener("click", act);
    if (on !== undefined) b.setAttribute("aria-pressed", on);
    return b;
  };
  const acts = (...all) => { const d = make("div", "cardacts"); d.append(...all.filter(Boolean)); return d; };
  const field = (label, el) => { const l = make("label", "", label); l.append(el); return l; };
  const bare = (hint, el) => { el.placeholder = hint; el.setAttribute("aria-label", hint); return el; }; // the hint sits inside, still read out
  const fields = (...all) => { const d = make("div", "fields"); d.append(...all); return d; };
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const invited = { battle: params.get("battle"), crew: params.get("crew") };

  let data = null, busy = false;
  async function call(job, body = {}) {
    let res, answer;
    try {
      res = await fetch("api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, do: job, voter, ...thisDevice() }) });
      answer = await res.json();
    } catch { throw new Error("That did not work. Try again."); }
    if (!res.ok) throw Object.assign(new Error(answer.error), { status: res.status });
    if (answer.out) { signOut(); throw new Error("This device was disconnected."); }
    data = answer; return answer;
  }
  // A panel redraws itself, and says what went wrong in its own words. `keep` holds what was typed.
  function panel(id, view) {
    const el = $(id); let wrong = "";
    const show = () => {
      const [title, ...inside] = view();
      const all = inside.flat().filter(Boolean);
      el.replaceChildren(make("h2", "", title), ...all);
      el.classList.toggle("team", all.some(x => x.className === "score"));
      if (wrong) { const w = p(wrong, "wrong"); w.setAttribute("role", "alert"); el.append(w); }
      wrong = "";
    };
    // Runs one tap at a time, then redraws and moves the keyboard to the new heading.
    show.after = async act => {
      if (busy) return;
      busy = true; el.setAttribute("aria-busy", "true");
      try { await act(); } catch (e) { wrong = e.message; }
      busy = false; el.removeAttribute("aria-busy"); drawAll();
      const h = el.querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true });
      if (h.getBoundingClientRect().top < 0) h.scrollIntoView({ block: "start" });
    };
    return show;
  }
  const link = (kind, id) => `${location.origin}/${kind}/${id}`;

  // The yellow block that starts a battle or crew card: a number and what it counts, or a picture.
  function block(n, text, icon) {
    const d = make("div", "score"), short = icon ? "" : new Intl.NumberFormat("en-GB", { notation: "compact" }).format(n);
    if (icon) d.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>`;
    else d.append(make("b", short.length > 3 ? "long" : short.length > 2 ? "mid" : "", short), make("span", "", text));
    return d;
  }
  const back = text => p(text, "back");

  // ---- Battles
  let chosen = [], open = null, invite = null;
  // A tall panel with the fan's picture and name on top, then what to fill in, then one button.
  // Their name is only asked for when there isn't one that works. `inside` makes the middle and is given
  // a way to set the note and switch the button on. `send` does the work. Without it there is no button.
  function fill(e, title, { label, seen, inside, send, under, extra, sub, last }) {
    const known = data?.name || store.get("name", ""), body = $("pbody"), wrong = p("", "wrong"), note = p("");
    const input = Object.assign(make("input"), { value: known, maxLength: 20, autocomplete: "given-name", name: "given-name" });
    const ask = fields(bare("First name", input));
    const go = send && button(label, async () => {
      if (busy) return;
      busy = true; wrong.textContent = ""; $("panel").setAttribute("aria-busy", "true");
      try {
        await send(input.value); store.set("name", input.value.trim());
        sheet.close(true); drawAll(); $(under).querySelector(".main")?.focus({ preventScroll: true });
      } catch (e) {
        wrong.textContent = e.message;
        if (/first name/i.test(e.message)) { ask.hidden = false; input.focus(); }
      }
      busy = false; $("panel").removeAttribute("aria-busy");
    }, { main: true });
    const mark = (text, ready) => { note.textContent = text; if (go) go.disabled = !ready; };
    const head = Object.assign(make("h2", "", title), { id: "ptitle", tabIndex: -1 }), words = make("div"), foot = make("div");
    words.append(head); if (sub || (known && !extra)) words.append(p(sub || known));
    $("whose").replaceChildren(...(known && !extra ? [face({ name: known, photo: data?.photo })] : []), words);
    ask.hidden = !!known || !go; note.setAttribute("role", "status"); wrong.setAttribute("role", "alert");
    body.replaceChildren(ask, ...inside(mark)); if (go) foot.append(note, go);
    $("pfoot").hidden = !go && !last; $("pfoot").replaceChildren(...(go ? [wrong, p(`${seen} 13+`, "small"), foot] : last ? [last] : []));
    sheet.open(e.currentTarget); body.scrollTop = 0; head.focus({ preventScroll: true });
  }
  // Rows with a tick, 15 at a time, and a search that looks through all of them, showing or not.
  // "More" adds to the same list.
  const plain = s => s.normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").toLowerCase();
  function rows(all, { find, more, none }, { key, big, small, on, tap }) {
    const list = make("ol", "songs3"), empty = p(none, "none3"), bar = make("label", "find3");
    const input = Object.assign(make("input"), { type: "search", placeholder: find, autocomplete: "off", enterKeyHint: "search" });
    let shown = 0, found = all;
    const mark = () => { for (const b of list.querySelectorAll("button")) { const [is, off] = on(b.dataset.id); b.setAttribute("aria-pressed", is); b.disabled = !!off; } };
    const add = () => {
      list.append(...found.slice(shown, shown + 15).map(x => {
        const li = make("li"), b = make("button"), words = make("span"), dot = make("i");
        b.type = "button"; b.dataset.id = key(x); dot.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-tick"/></svg>';
        words.append(make("b", "", big(x)), small ? make("span", "", small(x)) : ""); b.append(words, dot); li.append(b);
        b.addEventListener("click", () => {
          tap(b.dataset.id); mark();
          if (matchMedia("(pointer:coarse)").matches && document.activeElement.matches("input")) document.activeElement.blur(); // puts the phone's keyboard away
        });
        return li;
      }));
      shown += 15; next.hidden = shown >= found.length; mark();
    };
    const next = button(more, () => { add(); list.children[shown - 15]?.firstChild.focus({ preventScroll: true }); });
    input.setAttribute("aria-label", find); empty.setAttribute("role", "status");
    input.addEventListener("input", () => {
      const words = plain(input.value).split(" ").filter(Boolean);
      found = all.filter(x => { const text = plain(`${big(x)} ${small ? small(x) : ""}`); return words.every(w => text.includes(w)); });
      shown = 0; list.replaceChildren(); add(); empty.textContent = found.length ? "" : none;
    });
    input.addEventListener("keydown", e => { if (e.key === "Enter") input.blur(); else if (e.key === "Escape" && input.value) e.stopPropagation(); });
    bar.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-find"/></svg>'; bar.append(input);
    next.className = "more3"; add(); empty.textContent = "";
    return [bar, list, empty, next];
  }
  // What is picked stays picked when the panel closes, until the battle is sent.
  const pickSongs = (e, { label, seen, send }) => fill(e, "Pick 3 songs", {
    label, seen, under: "battle", send: async name => { await send(name); chosen = []; },
    inside: mark => {
      const count = () => mark(`${chosen.length} of 3`, chosen.length === 3);
      count();
      return rows([...new Set([...chosen, ...ranking()].map(byId).filter(Boolean).concat(ALL))], { find: "Search songs or artists", more: "More songs", none: "No songs found." }, {
        key: v => v.id, big: v => v.title, small: v => v.artist,
        on: id => [chosen.includes(id), !chosen.includes(id) && chosen.length === 3],
        tap: id => { chosen = chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id]; count(); }
      });
    }
  });
  // Someone's picture, or their first letter
  function face(who) {
    const d = make("div", "mug", who.photo ? "" : [...(who.name || "?")][0].toUpperCase());
    if (who.photo) d.append(Object.assign(make("img"), { src: who.photo, alt: "" })); else d.setAttribute("aria-hidden", "true");
    return d;
  }
  // Reporting takes a friend's picture down for good, so it asks once more.
  const report = (id, after) => {
    const b = button("Report picture", () => {
      if (b.dataset.sure) return drawBattle.after(async () => { await call("report", { id }); after?.(); });
      b.dataset.sure = 1; b.querySelector("span").textContent = "Take it down?";
    });
    b.className = "report"; return b;
  };
  let peeking = false;
  function theirs(b, who) {
    const d = make("details", "theirs"), list = make("ol", "liked"), songs = b.friend.likes.map(byId).filter(Boolean).slice(0, 10);
    if (!songs.length && !b.friend.photo) return null;
    d.open = peeking; d.addEventListener("toggle", () => { peeking = d.open; });
    list.append(...songs.map(v => {
      const li = make("li"), go = make("button"), words = make("span"); go.type = "button";
      words.append(make("b", "", v.title), make("span", "", v.artist)); go.append(words);
      go.addEventListener("click", () => play(v, "tap")); li.append(go); return li;
    }));
    d.append(make("summary", "", `Songs ${who} likes`), songs.length ? list : p("None yet."));
    if (b.friend.photo) d.append(acts(report(b.id)));
    return d;
  }
  function side(title, songs, total, leads, who) {
    const d = make("div", "side3" + (leads ? " leads" : "")), list = make("ol"), top = make("div", "top");
    top.append(face(who), make("h3", "", title));
    d.append(top, p(count(total, "point"), "total"));
    list.append(...songs.map(s => {
      const li = make("li"), v = byId(s.id);
      li.append(make("b", "", v?.title || "A song that has left"), make("span", "", s.place ? `No. ${s.place}` : "Outside"), make("i", "", s.points));
      return li;
    }));
    d.append(list); return d;
  }
  const sum = songs => songs.reduce((n, s) => n + s.points, 0);
  const begin = e => pickSongs(e, {
    label: "Get my link", seen: "Your link shows your name and picture. Once a friend plays, you both see the songs you like.",
    send: async name => { open = (await call("challenge", { name, songs: chosen })).id; }
  });
  function battleView() {
    if (invite?.state === "invite") {
      const who = invite.friend.name || "A friend";
      const from = make("div", "sender");
      if (invite.friend.photo) from.append(face(invite.friend), report(invite.id, () => { invite.friend.photo = null; }));
      const take = e => pickSongs(e, {
        label: "Take the battle", seen: `You and ${who} will see each other's name, picture and liked songs.`,
        send: async name => { open = (await call("take", { id: invite.id, name, songs: chosen })).id; invite = null; }
      });
      return [`${who} challenged you`, block(3, "songs each"), back("Highest in the chart wins"), invite.friend.photo && from,
        acts(button("Pick 3 songs", take, { main: true }), button("Not now", () => { invite = null; drawBattle(); }))];
    }
    const lost = invite && { taken: "Someone else took that battle.", gone: "That battle has ended." }[invite.state];
    if (!data.battles.length) return ["Beat a friend", block(3, "songs each"), back("Highest in the chart wins"), lost && p(lost, "small"), acts(button("Pick 3 songs", begin, { main: true }))];
    const b = data.battles.find(b => b.id === open) || data.battles[0], who = b.friend?.name || "Your friend";
    const tabs = data.battles.length > 1 && make("div", "kinds");
    if (tabs) {
      tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Your battles");
      tabs.append(...data.battles.map(x => button(x.friend ? x.friend.name || "Friend" : "Waiting", () => { open = x.id; drawBattle(); }, { on: x === b })));
    }
    const fresh = button("New battle", begin);
    const pic = !data.photo && make("div", "sender"); if (pic) pic.append(mine("Add your picture"));
    if (b.state === "open") return ["Send it to a friend", block(3, "songs picked"), songsLine(b.songs), pic, tabs, lost && p(lost, "small"),
      acts(button("Share", e => shareIt(e.currentTarget, "I've picked my Top 3 on Nxxtup. Think yours can beat it?", link("battle", b.id)), { main: true, ic: "share" }), fresh)];
    const you = sum(b.songs), them = sum(b.friend.songs), over = b.state === "over", soon = b.state === "soon";
    const title = soon ? `You and ${who}` : you === them ? (over ? "It's a draw" : "You're level")
      : over ? (you > them ? `You beat ${who}` : `${who} won`) : you > them ? "You're ahead" : `${who} is ahead`;
    const two = make("div", "versus"); two.append(side("You", b.songs, you, !soon && you > them, data), side(who, b.friend.songs, them, !soon && them > you, b.friend));
    return [title, lost && p(lost), tabs, p(over ? "Finished" : soon ? "Starts Monday" : "Ends Sunday"), two,
      acts(over ? button("Rematch", begin, { main: true }) : button("Vote for my songs", () => {
        const hearts = b.songs.map(s => document.querySelector(`#ten .heart[data-id="${s.id}"]`)).filter(Boolean);
        const to = hearts.find(h => h.getAttribute("aria-pressed") !== "true") || hearts[0] || $("ten").querySelector(".heart");
        to.scrollIntoView({ block: "center", behavior: "smooth" }); to.focus({ preventScroll: true });
      }, { main: true, ic: "keep" }), !over && fresh), theirs(b, who)];
  }
  const mine = text => Object.assign(make("a", "more", text), { href: "profile.html" });
  const songsLine = songs => p(songs.map(s => byId(s.id)?.title).filter(Boolean).join(", "), "back");
  const drawBattle = panel("battle", battleView);

  // The list itself belongs to app.js, which keeps it up to date. It only moves into the panel and back.
  $("others").addEventListener("click", e => fill(e, "Your other votes", { extra: true, seen: "", inside: () => [$("mine")] }));
  $("panel").addEventListener("close", () => { if ($("panel").contains($("mine"))) $("keptMine").append($("mine")); });
  new MutationObserver(() => { if (!$("mine").firstChild && $("panel").contains($("mine"))) sheet.close(); }).observe($("mine"), { childList: true });

  // ---- Crews
  // Artists with the most songs here come first, then by name.
  const played = ALL.flatMap(credited).reduce((n, a) => n.set(a, (n.get(a) || 0) + 1), new Map());
  const artists = [...played.keys()].sort((a, b) => played.get(b) - played.get(a) || a.localeCompare(b));
  const form = { name: "", artist: "" };
  let look = null;
  const SEEN = "Everyone with the crew's link sees your name and picture.";
  // Up to five small pictures on top of each other, then "Ada, Tolu and 12 others". Tapping them shows who is who.
  function crowd(c) {
    const b = make("button", "crowd"), stack = make("span", "stack"), rest = c.fans - Math.min(2, c.people.length);
    const named = c.people.slice(0, 2).map((x, i) => x.you ? (i ? "you" : "You") : x.name);
    if (rest) named.push(`${rest.toLocaleString("en-GB")} ${named.length ? (rest === 1 ? "other" : "others") : (rest === 1 ? "fan" : "fans")}`);
    b.type = "button"; stack.append(...c.people.map(face));
    b.append(stack, make("span", "", c.fans === 1 && c.people[0]?.you ? "Just you so far" : named.length < 2 ? named[0] : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`));
    b.insertAdjacentHTML("beforeend", '<svg class="ic" aria-hidden="true"><use href="#i-on"/></svg>');
    b.addEventListener("click", e => fill(e, c.name, { extra: true, sub: `${count(c.votes, "vote")} for ${c.artist} this week`, inside: () => [people(c)], last: c.id === data.crew?.id && leave() }));
    b.disabled = !c.people.length; return b;
  }
  // Leaving sits in the panel, out of the way, and asks once more.
  function leave() {
    const b = button("Leave crew", async () => {
      const words = b.querySelector("span");
      if (!b.dataset.sure) { b.dataset.sure = 1; words.textContent = "Tap again to leave"; return; }
      b.disabled = true;
      try { await call("leave"); sheet.close(true); drawAll(); $("crew").querySelector(".main")?.focus({ preventScroll: true }); }
      catch (e) { b.disabled = false; words.textContent = e.message; }
    });
    b.className = "leave"; return b;
  }
  function people(c) {
    const list = make("ol", "folk"), rest = c.fans - c.people.length;
    list.append(...c.people.map(x => {
      const li = make("li"); li.append(face(x), make("b", "", x.you ? "You" : x.name));
      if (x.photo && !x.you) {
        const b = button("Report picture", async () => {
          const words = b.querySelector("span");
          if (!b.dataset.sure) { b.dataset.sure = 1; words.textContent = "Take it down?"; return; }
          b.disabled = true;
          try { await call("report", { crew: c.id, who: x.who }); x.photo = null; b.remove(); li.firstChild.replaceWith(face(x)); drawCrew(); }
          catch (e) { b.disabled = false; words.textContent = e.message; }
        });
        b.className = "report"; li.append(b);
      }
      return li;
    }));
    if (rest) list.append(make("li", "", `And ${rest.toLocaleString("en-GB")} more`));
    return list;
  }
  const start = e => fill(e, "Start a crew", {
    label: "Start", seen: SEEN, under: "crew",
    send: async first => { await call("start", { ...form, first }); form.name = form.artist = ""; },
    inside: mark => {
      const name = Object.assign(make("input"), { value: form.name, maxLength: 30, autocomplete: "off", enterKeyHint: "done" });
      const check = () => mark(form.artist ? `Backing ${form.artist}` : "", form.name.trim() && form.artist);
      name.addEventListener("input", () => { form.name = name.value; check(); }); check();
      return [fields(bare("Crew name, e.g. Sunday Jollof", name)), ...rows(form.artist ? [...new Set([form.artist, ...artists])] : artists, { find: "Search artist you back", more: "More artists", none: "No artists found." }, {
        key: a => a, big: a => a, on: a => [a === form.artist], tap: a => { form.artist = a; check(); }
      })];
    }
  });
  function crewView() {
    const c = data.crew;
    if (look && look.id !== c?.id) { // came with a crew's link
      const enter = first => call("join", { id: look.id, first }).then(() => { look = null; });
      return [`Join ${look.name}?`, block(look.votes, look.votes === 1 ? "vote this week" : "votes this week"), back(`Backing ${look.artist}`), crowd(look),
        p(`Your votes for their songs count for the crew.${c ? ` You'll leave ${c.name}.` : ""} ${SEEN} 13+`, "small"),
        acts(button("Join", e => data.name ? drawCrew.after(() => enter()) : fill(e, `Join ${look.name}`, { label: "Join", seen: SEEN, under: "crew", send: enter, inside: mark => { mark("", true); return []; } }), { main: true }),
          button("Not now", () => { look = null; drawCrew(); }))];
    }
    if (c) return [c.name, block(c.votes, c.votes === 1 ? "vote this week" : "votes this week"), back(`Backing ${c.artist}`), crowd(c),
      c.unseen && p("Only you see your name here. Crews now show names and pictures to everyone with the link. 13+", "small"),
      acts(button("Invite", e => shareIt(e.currentTarget, `Join ${c.name} on Nxxtup. We're backing ${c.artist}.`, link("crew", c.id)), { main: true, ic: "share" }),
        c.unseen && button("Show my name", () => drawCrew.after(() => call("join", { id: c.id, first: data.name || undefined }))))];
    return ["Crews", block(0, "", "friends"), back("Back an artist together"), acts(button("Start a crew", start, { main: true }))];
  }
  const drawCrew = panel("crew", crewView);

  // ---- The badge. send.js draws it, so it looks the same on the profile page.
  function drawBadge() {
    const all = data.called.map(c => byId(c.song)).filter(Boolean);
    drawCalled($("called"), all, e => fill(e, "You called it", { extra: true, seen: "", inside: () => [calledList(all)] }));
  }

  function drawAll() { if (!data) return; $("social").hidden = false; drawBattle(); drawCrew(); drawBadge(); }
  // Called when the Top 10 opens and after each vote.
  let looked = false;
  async function refresh() {
    if (busy) return;
    try {
      if (!looked) {
        if (invited.battle) { const { battle } = await call("battle", { id: invited.battle }); if (battle.songs) open = battle.id; else invite = battle; }
        if (invited.crew) look = (await call("crew", { id: invited.crew })).invite;
      }
      if (looked || !(invited.battle || invited.crew)) await call("me");
      looked = true;
    } catch { return; } // the rest of the page works without it
    drawAll();
  }
  document.body.classList.toggle("invited", !!(invited.battle || invited.crew));
  if (invited.crew && !invited.battle) $("social").prepend($("crew"));
  window.social = { refresh };
})();
