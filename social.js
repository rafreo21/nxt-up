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
      el.replaceChildren(make("h2", "", title), ...inside.flat().filter(Boolean));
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

  // ---- Battles
  let chosen = [], open = null, invite = null;
  // The songs open in a tall panel. What is picked stays picked when it closes, until the battle is sent.
  function pickSongs(e, { label, seen, send }) {
    const known = data.name || store.get("name", "");
    const list = make("ol", "songs3"), note = p("", ""), wrong = p("", "wrong"), body = $("pbody");
    const pool = [...new Set([...chosen, ...ranking()].map(byId).filter(Boolean).concat(ALL))];
    const input = Object.assign(make("input"), { value: known, maxLength: 20, autocomplete: "given-name", name: "given-name" });
    const ask = fields(field("First name", input)), more = button("More songs", () => { add(); list.children[shown - 15]?.firstChild.focus({ preventScroll: true }); });
    const go = button(label, async () => {
      if (busy) return;
      busy = true; wrong.textContent = ""; $("panel").setAttribute("aria-busy", "true");
      try {
        await send(input.value); store.set("name", input.value.trim()); chosen = [];
        sheet.close(); drawAll(); $("battle").querySelector(".main")?.focus({ preventScroll: true });
      } catch (e) {
        wrong.textContent = e.message;
        if (/first name/i.test(e.message)) { ask.hidden = false; input.focus(); } // only asked for when there isn't one that works
      }
      busy = false; $("panel").removeAttribute("aria-busy");
    }, { main: true });
    const mark = () => {
      note.textContent = `${chosen.length} of 3`; go.disabled = chosen.length !== 3;
      for (const b of list.querySelectorAll("button")) { const on = chosen.includes(b.dataset.id); b.setAttribute("aria-pressed", on); b.disabled = !on && chosen.length === 3; }
    };
    let shown = 0;
    function add() {
      list.append(...pool.slice(shown, shown + 15).map(v => {
        const li = make("li"), b = make("button"), words = make("span"), dot = make("i");
        b.type = "button"; b.dataset.id = v.id; dot.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-tick"/></svg>';
        words.append(make("b", "", v.title), make("span", "", v.artist)); b.append(words, dot); li.append(b);
        b.addEventListener("click", () => { chosen = chosen.includes(v.id) ? chosen.filter(x => x !== v.id) : [...chosen, v.id]; mark(); });
        return li;
      }));
      shown += 15; more.hidden = shown >= pool.length; mark();
    }
    add();
    const title = Object.assign(make("h2", "", "Pick 3 songs"), { id: "ptitle", tabIndex: -1 }), words = make("div"), foot = make("div");
    words.append(title); if (known) words.append(p(known));
    $("whose").replaceChildren(...(known ? [face({ name: known, photo: data.photo })] : []), words);
    ask.hidden = !!known; more.className = "more3"; note.setAttribute("role", "status"); wrong.setAttribute("role", "alert");
    body.replaceChildren(ask, list, more); foot.append(note, go);
    $("pfoot").replaceChildren(wrong, p(`${seen} 13+`, "small"), foot);
    sheet.open(e.currentTarget); body.scrollTop = 0; title.focus({ preventScroll: true });
  }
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
      return [`${who} challenged you`, invite.friend.photo && from, p("3 songs each. Highest in the chart wins."),
        acts(button("Pick 3 songs", take, { main: true }), button("Not now", () => { invite = null; drawBattle(); }))];
    }
    const lost = invite && { taken: "Someone else took that battle.", gone: "That battle has ended." }[invite.state];
    if (!data.battles.length) return ["Beat a friend", lost && p(lost), p("3 songs each. Highest in the chart wins."), acts(button("Pick 3 songs", begin, { main: true }))];
    const b = data.battles.find(b => b.id === open) || data.battles[0], who = b.friend?.name || "Your friend";
    const tabs = data.battles.length > 1 && make("div", "kinds");
    if (tabs) {
      tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Your battles");
      tabs.append(...data.battles.map(x => button(x.friend ? x.friend.name || "Friend" : "Waiting", () => { open = x.id; drawBattle(); }, { on: x === b })));
    }
    const fresh = button("New battle", begin);
    if (b.state === "open") return ["Send it to a friend", lost && p(lost), tabs, songsLine(b.songs),
      acts(button("Share", e => shareIt(e.currentTarget, "I've picked my Top 3 on Nxxtup. Think yours can beat it?", link("battle", b.id)), { main: true, ic: "share" }), fresh, !data.photo && mine("Add your picture"))];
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
  const songsLine = songs => p(songs.map(s => byId(s.id)?.title).filter(Boolean).join(", "), "mine");
  const drawBattle = panel("battle", battleView);

  // ---- Crews
  const KINDS = { chat: "Group chat", uni: "Uni", city: "City" };
  const artists = [...new Set(ALL.flatMap(credited))].sort((a, b) => a.localeCompare(b));
  const form = { chat: "", uni: "", city: "", artist: "" };
  let starting = false, kind = "chat", look = null;
  const about = c => `${KINDS[c.kind]}, backing ${c.artist}`;
  function choose(key, names, first) {
    const s = make("select"); s.append(Object.assign(make("option", "", first), { value: "" }), ...names.map(n => make("option", "", n)));
    s.value = form[key]; s.addEventListener("change", () => { form[key] = s.value; }); return s;
  }
  function crewView() {
    const c = data.crew;
    if (look && look.id !== c?.id) return [`Join ${look.name}?`, p(about(look)),
      c && p(`You'll leave ${c.name}.`),
      acts(button("Join", () => drawCrew.after(async () => { await call("join", { id: look.id }); look = null; }), { main: true }), button("Cancel", () => { look = null; drawCrew(); }))];
    if (starting) {
      const type = make("div", "kinds"); type.setAttribute("role", "group"); type.setAttribute("aria-label", "Kind of crew");
      type.append(...Object.entries(KINDS).map(([k, t]) => button(t, () => { kind = k; drawCrew(); }, { on: k === kind })));
      let name;
      if (kind === "chat") { name = Object.assign(make("input"), { value: form.chat, maxLength: 30, placeholder: "Sunday Jollof", autocomplete: "off" }); name.addEventListener("input", () => { form.chat = name.value; }); }
      else name = choose(kind, PLACES[kind], `Choose your ${kind}`);
      return ["Start a crew", type, fields(field(kind === "chat" ? "Name" : `Your ${kind}`, name), field("Artist you back", choose("artist", artists, "Choose an artist"))),
        p(kind === "chat" ? "Only people with your link see the name." : "Everyone sees the crew, not who is in it.", "small"),
        acts(button("Start", () => drawCrew.after(async () => {
          if (!form[kind].trim() || !form.artist) throw new Error(kind === "chat" ? "Add a name and choose an artist." : `Choose your ${kind} and an artist.`);
          await call("start", { kind, name: form[kind], artist: form.artist }); starting = false;
        }), { main: true }), button("Cancel", () => { starting = false; drawCrew(); }))];
    }
    const table = data.table.length ? make("ol", "crews") : null;
    table?.append(...data.table.map((t, i) => {
      const li = make("li", t.id === c?.id ? "us" : ""), w = make("div");
      w.append(make("b", "", t.name), make("span", "", about(t)));
      li.append(make("span", "rank", i + 1), w, make("span", "n", count(t.votes, "vote")));
      if (t.id !== c?.id) { const b = button("Join", () => { look = t; drawCrew(); }); b.setAttribute("aria-label", `Join ${t.name}, backing ${t.artist}`); li.append(b); }
      return li;
    }));
    const start = () => { starting = true; drawCrew(); };
    if (c) return [c.name, p(`${about(c)}. ${count(c.votes, "vote")}, ${count(c.fans, "fan")}.`), table,
      acts(button("Invite", e => shareIt(e.currentTarget, `Join ${c.name} on Nxxtup. We're backing ${c.artist}.`, link("crew", c.id)), { main: true, ic: "share" }),
        button("Leave", () => drawCrew.after(() => call("leave"))))];
    return ["Crews", p("Back an artist with your group chat, uni or city."),
      table, acts(button("Start a crew", start, { main: true }))];
  }
  const drawCrew = panel("crew", crewView);

  // ---- The badge: your vote came while the song was outside the Top 10, and other fans then took it in.
  async function badgeCard(v) {
    const on = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
    await paintBadge(v, on);
    return new Promise(done => on.toBlob(b => done(new File([b], "i-called-it.png", { type: "image/png" })), "image/png"));
  }
  function drawBadge() {
    const mine = data.called.map(c => ({ ...c, v: byId(c.song) })).filter(c => c.v), c = mine[0];
    $("called").hidden = !c;
    if (!c) return;
    const row = make("div", "called"), words = make("div");
    const save = button("", async () => saveFile(await badgeCard(c.v)), { ic: "save" });
    save.className = "quiet"; save.title = "Save picture"; save.setAttribute("aria-label", "Save picture");
    words.append(p(`You voted for ${c.v.title} before it hit the Top 10.`));
    if (mine.length > 1) words.append(p(`${mine.length} called so far`));
    words.append(acts(button("Share", async e => { const b = e.currentTarget; shareIt(b, `I voted for ${c.v.title} before it hit the Top 10.`, songUrl(c.v, true), await badgeCard(c.v)); }, { main: true, ic: "share" }), save));
    row.append(Object.assign(make("img"), { src: "badge-yellow.webp", width: 132, height: 132, alt: "" }), words);
    $("called").replaceChildren(make("h2", "", "You called it"), row);
  }

  function drawAll() { if (!data) return; $("social").hidden = false; drawBattle(); drawCrew(); drawBadge(); }
  // Called when the Top 10 opens and after each vote. It never redraws while someone is filling a form in.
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
    if (starting) { $("social").hidden = false; if (!$("battle").firstChild) drawAll(); return; }
    drawAll();
  }
  document.body.classList.toggle("invited", !!(invited.battle || invited.crew));
  if (invited.crew && !invited.battle) $("social").prepend($("crew"));
  window.social = { refresh };
})();
