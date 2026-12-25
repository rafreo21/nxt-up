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
      res = await fetch("api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, do: job, voter }) });
      answer = await res.json();
    } catch { throw new Error("That did not go through. Try again."); }
    if (!res.ok) throw Object.assign(new Error(answer.error), { status: res.status });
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
  async function send(link, text, b) {
    const phone = matchMedia("(pointer:coarse)").matches && !!navigator.share, label = b.querySelector("span");
    if (phone) { try { await navigator.share({ text, url: link }); } catch {} return; }
    try { await navigator.clipboard.writeText(`${text} ${link}`); label.textContent = "Copied"; } catch { label.textContent = link; }
  }
  const link = (kind, id) => `${location.origin}${location.pathname}?${kind}=${id}`;

  // ---- Battles
  let picking = "", chosen = [], first = store.get("name", ""), many = 15, open = null, invite = null;
  const pool = () => [...new Set([...ranking().map(byId), ...ALL])];
  function picker(label, act, seen) {
    const grid = make("div", "pick3"), note = p("", "chartnote"), go = button(label, () => drawBattle.after(act), { main: true });
    const list = [...new Set([...pool().slice(0, many), ...chosen.map(byId)])];
    const mark = () => {
      note.textContent = chosen.length === 3 ? "That's your three." : `${chosen.length} of 3 picked.`;
      go.disabled = chosen.length !== 3;
      for (const b of grid.children) { const on = chosen.includes(b.dataset.id); b.setAttribute("aria-pressed", on); b.disabled = !on && chosen.length === 3; }
    };
    grid.append(...list.map(v => {
      const b = make("button"); b.type = "button"; b.dataset.id = v.id;
      b.append(make("b", "", v.title), make("span", "", v.artist));
      b.addEventListener("click", () => { chosen = chosen.includes(v.id) ? chosen.filter(x => x !== v.id) : [...chosen, v.id]; mark(); });
      return b;
    }));
    note.setAttribute("role", "status"); mark();
    const input = Object.assign(make("input"), { value: first, maxLength: 20, autocomplete: "given-name", name: "given-name" });
    input.addEventListener("input", () => { first = input.value; });
    const more = many < ALL.length && button("Show more songs", () => { many += 15; drawBattle(); });
    const f = fields(field("Your first name", input)); f.classList.add("one");
    return [grid, note, more && acts(more), f, p(`${seen} You must be 13 or over.`, "small"),
      acts(go, button("Not now", () => { picking = ""; chosen = []; invite = null; drawBattle(); }))];
  }
  function side(title, songs, total, leads) {
    const d = make("div", "side3" + (leads ? " leads" : "")), list = make("ol");
    d.append(make("h3", "", title), p(count(total, "point"), "total"));
    list.append(...songs.map(s => {
      const li = make("li"), v = byId(s.id);
      li.append(make("b", "", v?.title || "A song that has left"), make("span", "", s.place ? `No. ${s.place}, ${count(s.points, "point")}` : "Not in the Top 10, 0 points"));
      return li;
    }));
    d.append(list); return d;
  }
  const sum = songs => songs.reduce((n, s) => n + s.points, 0);
  const begin = () => { picking = "new"; chosen = []; drawBattle(); };
  function battleView() {
    if (invite?.state === "invite") {
      const who = invite.friend.name || "A friend";
      return [`${who} thinks they can beat you`, p(`${who} has picked three songs. Pick yours to see them. Whoever's songs finish higher in the chart wins.`),
        ...picker("Take the battle", async () => {
          const { id } = await call("take", { id: invite.id, name: first, songs: chosen });
          store.set("name", first.trim()); open = id; invite = null; chosen = [];
        }, `${who} will see your first name.`)];
    }
    if (picking === "new") return ["Pick your Top 3", p("Your friend won't see your songs until they've picked theirs."),
      ...picker("Get my link", async () => {
        const { id } = await call("challenge", { name: first, songs: chosen });
        store.set("name", first.trim()); open = id; picking = ""; chosen = [];
      }, "Anyone you give the link to can see your first name.")];
    const lost = invite && { taken: "Someone else has already taken that battle.", gone: "That battle has finished or the link has expired." }[invite.state];
    if (!data.battles.length) return ["Beat a friend", lost && p(lost), p("Pick three songs each. Whoever's songs finish higher this week wins."), acts(button("Pick my Top 3", begin, { main: true }))];
    const b = data.battles.find(b => b.id === open) || data.battles[0], who = b.friend?.name || "Your friend";
    const tabs = data.battles.length > 1 && make("div", "kinds");
    if (tabs) {
      tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Your battles");
      tabs.append(...data.battles.map(x => button(x.friend ? x.friend.name || "Friend" : "Waiting", () => { open = x.id; drawBattle(); }, { on: x === b })));
    }
    const fresh = button("New battle", begin);
    if (b.state === "open") return ["Challenge a friend", lost && p(lost), tabs, p("Your three are locked in. Send this link to one friend. The battle starts when they pick theirs."), songsLine(b.songs),
      acts(button(matchMedia("(pointer:coarse)").matches && navigator.share ? "Send the link" : "Copy link",
        e => send(link("battle", b.id), "I've picked my Top 3 on Nxt Up. Think yours can beat it?", e.currentTarget), { main: true, ic: "copy" }), fresh)];
    const you = sum(b.songs), them = sum(b.friend.songs), over = b.state === "over", soon = b.state === "soon";
    const title = soon ? `You and ${who} start on Monday` : you === them ? (over ? "It's a draw" : "You're level")
      : over ? (you > them ? `You beat ${who}` : `${who} won`) : you > them ? "You're ahead" : `${who} is ahead`;
    const two = make("div", "versus"); two.append(side("You", b.songs, you, !soon && you > them), side(who, b.friend.songs, them, !soon && them > you));
    return [title, lost && p(lost), tabs, p(over ? "The week is over." : soon ? "This is where your songs are now. The chart starts again on Monday." : "Songs can still move. It ends on Sunday at midnight."), two,
      acts(over ? button("Ask for a rematch", begin, { main: true }) : button("Vote for my songs", () => {
        const hearts = b.songs.map(s => document.querySelector(`#ten .heart[data-id="${s.id}"]`)).filter(Boolean);
        const to = hearts.find(h => h.getAttribute("aria-pressed") !== "true") || hearts[0] || $("ten").querySelector(".heart");
        to.scrollIntoView({ block: "center", behavior: "smooth" }); to.focus({ preventScroll: true });
      }, { main: true, ic: "keep" }), !over && fresh)];
  }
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
    if (look && look.id !== c?.id) return [`Join ${look.name}?`, p(`${about(look)}. ${count(look.votes, "vote")} this week from ${count(look.fans, "fan")}. Your votes for ${look.artist} will count for the crew.`),
      c && p(`You'll leave ${c.name}. You can only be in one crew.`),
      acts(button("Join", () => drawCrew.after(async () => { await call("join", { id: look.id }); look = null; }), { main: true }), button("Not now", () => { look = null; drawCrew(); }))];
    if (starting) {
      const type = make("div", "kinds"); type.setAttribute("role", "group"); type.setAttribute("aria-label", "Kind of crew");
      type.append(...Object.entries(KINDS).map(([k, t]) => button(t, () => { kind = k; drawCrew(); }, { on: k === kind })));
      let name;
      if (kind === "chat") { name = Object.assign(make("input"), { value: form.chat, maxLength: 30, placeholder: "Sunday Jollof", autocomplete: "off" }); name.addEventListener("input", () => { form.chat = name.value; }); }
      else name = choose(kind, PLACES[kind], `Choose your ${kind}`);
      return ["Start a crew", type, fields(field(kind === "chat" ? "Name" : `Your ${kind}`, name), field("Artist you back", choose("artist", artists, "Choose an artist"))),
        p(kind === "chat" ? "Only people with your link can see the name." : `Everyone can see your ${kind} on the table, but not who is in it.`, "small"), c && p(`You'll leave ${c.name}. You can only be in one crew.`),
        acts(button("Start it", () => drawCrew.after(async () => {
          if (!form[kind].trim() || !form.artist) throw new Error(kind === "chat" ? "Add a name and choose an artist." : `Choose your ${kind} and an artist.`);
          await call("start", { kind, name: form[kind], artist: form.artist }); starting = false;
        }), { main: true }), button("Not now", () => { starting = false; drawCrew(); }))];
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
    if (c) return [c.name, p(`${about(c)}. ${count(c.votes, "vote")} this week from ${count(c.fans, "fan")}${c.place ? `, No. ${c.place} of the unis and cities` : ""}. Every vote for ${c.artist} counts.`), table,
      acts(button("Invite people", e => send(link("crew", c.id), `Join ${c.name} on Nxt Up. We're backing ${c.artist}.`, e.currentTarget), { main: true, ic: "share" }),
        button("New crew", start), button("Leave", () => drawCrew.after(() => call("leave"))))];
    return ["Crews", p("Get your group chat, uni or city behind one artist. Every vote for them counts for your crew."),
      table || p("No uni or city has votes yet this week. Yours could be first.", "mine"), acts(button("Start a crew", start, { main: true }))];
  }
  const drawCrew = panel("crew", crewView);

  // ---- The badge: your vote came while the song was outside the Top 10, and other fans then took it in.
  const day = at => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long" }).format(new Date(at));
  async function shareBadge(v, b) {
    const on = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
    await paint(v, 0, true, on);
    const file = await new Promise(done => on.toBlob(x => done(new File([x], "i-called-it.png", { type: "image/png" })), "image/png"));
    if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ text: `I voted for ${v.title} before it reached the Top 10. ${location.origin}${location.pathname}?v=${v.id}&vote`, files: [file] }); } catch {}
      return;
    }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    b.querySelector("span").textContent = "Saved";
  }
  function drawBadge() {
    const mine = data.called.map(c => ({ ...c, v: byId(c.song) })).filter(c => c.v), c = mine[0];
    $("called").hidden = !c;
    if (!c) return;
    const row = make("div", "called"), words = make("div");
    const voted = day(c.voted), got = day(c.reached);
    words.append(p(`You voted for ${c.v.title} ${voted === got ? "before it reached the Top 10 on " + got : `on ${voted}. It reached the Top 10 on ${got}`}.`));
    if (mine.length > 1) words.append(p(`You've called ${mine.length} songs so far.`));
    words.append(acts(button(matchMedia("(pointer:coarse)").matches ? "Share my badge" : "Save my badge", e => shareBadge(c.v, e.currentTarget), { ic: "share" })));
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
    if (picking || invite?.state === "invite" || starting) { $("social").hidden = false; if (!$("battle").firstChild) drawAll(); return; }
    drawAll();
  }
  document.body.classList.toggle("invited", !!(invited.battle || invited.crew));
  if (invited.crew && !invited.battle) $("social").prepend($("crew"));
  window.social = { refresh };
})();
