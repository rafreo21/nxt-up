// Friend battles, crews and the "I called it" badge. PREVIEW ONLY: opens with ?social=preview, the people
// and numbers are made up, and nothing here is saved or sent.
(() => {
  const root = document.getElementById("social");
  root.hidden = false;
  const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
  const icon = id => `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const button = (text, act, { main, ic } = {}) => {
    const b = make("button", main ? "main" : "");
    b.type = "button"; b.innerHTML = ic ? icon(ic) : ""; b.append(text); b.addEventListener("click", act); return b;
  };
  // Buttons that need the real thing say so instead of doing nothing.
  const dud = e => { e.currentTarget.lastChild.data = "Not in the preview"; };
  const acts = (...all) => { const d = make("div", "cardacts"); d.append(...all); return d; };
  const box = (title, ...inside) => { const s = make("section", "social"); s.append(make("h2", "", title), ...inside.filter(Boolean)); return s; };
  const songs = () => ranking().slice(0, 15).map(byId);

  // ---- Battles: three songs each. No. 1 is worth 10 points, down to 1 for No. 10.
  const points = id => Math.max(0, 11 - (ranking().indexOf(id) + 1 || 11));
  const total = ids => ids.reduce((n, id) => n + points(id), 0);
  let step = "start", me = "Ada", friend = "Tolu", mine = [], theirs = [], said = "";
  const go = to => { step = to; said = ""; draw(); root.querySelector("h2").scrollIntoView({ block: "nearest" }); };
  const sample = at => songs().filter((v, i) => at.includes(i)).map(v => v.id);

  function side(name, ids, leads) {
    const d = make("div", "side3" + (leads ? " leads" : "")), list = make("ol");
    d.append(make("h3", "", name), make("p", "total", `${total(ids)} points`));
    list.append(...ids.map(id => {
      const li = make("li"), at = ranking().indexOf(id) + 1;
      li.append(make("b", "", byId(id).title), make("span", "", at && at <= 10 ? `No. ${at}, ${points(id)} ${points(id) === 1 ? "point" : "points"}` : "Not in the Top 10, 0 points"));
      return li;
    }));
    d.append(list); return d;
  }
  function picker(after, label) {
    const grid = make("div", "pick3"), count = make("p", "chartnote", ""), ok = button(label, after, { main: true });
    const show = () => {
      count.textContent = mine.length === 3 ? "That's your three." : `${mine.length} of 3 picked.`;
      ok.disabled = mine.length !== 3;
      grid.querySelectorAll("button").forEach(b => { const on = mine.includes(b.dataset.id); b.setAttribute("aria-pressed", on); b.disabled = !on && mine.length === 3; });
    };
    grid.append(...songs().map(v => {
      const b = make("button"); b.type = "button"; b.dataset.id = v.id;
      b.append(make("b", "", v.title), make("span", "", v.artist));
      b.addEventListener("click", () => { mine = mine.includes(v.id) ? mine.filter(x => x !== v.id) : [...mine, v.id]; show(); });
      return b;
    }));
    count.setAttribute("role", "status"); show();
    return [grid, count, acts(ok)];
  }
  function battle() {
    const p = text => make("p", "", text);
    if (step === "pick") return box("Pick your Top 3", p("Your friend won't see your songs until they've picked theirs."), ...picker(() => go("send"), "Next"));
    if (step === "send") return box("Challenge a friend", p(`${me}, your three are locked in. Send this link to one friend.`),
      acts(button("Copy link", () => { said = "This is a preview, so there is no link yet."; draw(); }, { main: true, ic: "copy" })), said && p(said));
    if (step === "invite") return box(`${friend} thinks they can beat you`, p(`${friend} has picked three songs. Pick yours to see them.`), ...picker(() => { theirs = sample([0, 3, 5]); go("score"); }, "Take the battle"));
    if (step === "score" || step === "result") {
      if (mine.length !== 3) mine = sample([2, 7, 8]);
      if (!theirs.length) theirs = sample([0, 3, 5]);
      const a = total(mine), b = total(theirs), over = step === "result";
      const title = a === b ? (over ? "It's a draw" : "You're level") : over ? (a > b ? `You beat ${friend}` : `${friend} won`) : a > b ? "You're ahead" : `${friend} is ahead`;
      const two = make("div", "versus"); two.append(side("You", mine, a > b), side(friend, theirs, b > a));
      return box(title, p(over ? "The week is over." : "Songs can still move. It ends on Sunday at midnight."), two,
        acts(over ? button("Ask for a rematch", () => { mine = []; theirs = []; go("pick"); }, { main: true }) : button("Vote for my songs", () => { said = "This would take you to the hearts in the chart."; draw(); }, { main: true, ic: "keep" })), said && p(said));
    }
    return box("Beat a friend", p("Pick three songs each. Whoever's songs finish higher this week wins."), acts(button("Pick my Top 3", () => { mine = []; go("pick"); }, { main: true })));
  }

  // ---- Crews: unis and cities come from a list, so nobody can put a rude name on the public table.
  // A group chat's name is only seen by people who have its link.
  let crew = "", kind = "Group chat";
  function crews() {
    const table = make("ol", "crews"), rows = [["London", "City", "Rema", 48], ["University of Leeds", "Uni", "Ayra Starr", 39], ["Manchester", "City", "Davido", 31]];
    table.append(...rows.map(([name, type, artist, n], i) => {
      const li = make("li"); const w = make("div"); w.append(make("b", "", name), make("span", "", `${type}, backing ${artist}`));
      li.append(make("span", "rank", i + 1), w, make("span", "n", `${n} votes`)); return li;
    }));
    if (crew === "form") {
      const type = make("div", "kinds"); type.setAttribute("role", "group"); type.setAttribute("aria-label", "Kind of crew");
      type.append(...["Group chat", "Uni", "City"].map(k => { const b = button(k, () => { kind = k; draw(); }); b.setAttribute("aria-pressed", k === kind); return b; }));
      const field = (label, el) => { const l = make("label", "", label); l.append(el); return l; };
      const choose = names => { const s = make("select"); s.append(...names.map(n => make("option", "", n))); return s; };
      const name = kind === "Group chat" ? Object.assign(make("input"), { maxLength: 30, placeholder: "Sunday Jollof" })
        : choose(kind === "Uni" ? ["University of Leeds", "King's College London", "University of Manchester"] : ["London", "Manchester", "Birmingham", "Leeds"]);
      const fields = make("div", "fields");
      fields.append(field(kind === "Group chat" ? "Name (only your crew sees it)" : `Your ${kind.toLowerCase()}`, name), field("Artist you back", choose(["Rema", "Ayra Starr", "Davido", "Asake", "Tiwa Savage"])));
      return box("Start a crew", type, fields, acts(button("Start it", () => { crew = "done"; draw(); }, { main: true }), button("Not now", () => { crew = ""; draw(); })));
    }
    return box("Crews", make("p", "", crew === "done" ? "Your crew is ready. Send the link, and every vote for your artist counts for the crew. (Preview: nothing was saved.)" : "Get your group chat, uni or city behind one artist. Every vote for them counts for your crew."), table,
      acts(crew === "done" ? button("Copy crew link", dud, { main: true, ic: "copy" }) : button("Start a crew", () => { crew = "form"; draw(); }, { main: true })));
  }

  // ---- The badge: only for a vote made while the song was still outside the Top 10.
  function badge() {
    const song = songs()[8], d = make("div", "called"), mark = make("div", "mark"), words = make("div");
    mark.append("I", document.createElement("br"), "called", document.createElement("br"), "it");
    words.append(make("p", "", `You voted for ${song.title} on Monday. It reached the Top 10 on Thursday.`), acts(button("Share my badge", dud, { ic: "share" })));
    d.append(mark, words); return box("You called it", d);
  }

  function draw() {
    const bar = make("div", "steps"); bar.append(make("b", "", "Preview. People and numbers are made up."));
    bar.append(...[["start", "1 Start"], ["pick", "2 Pick"], ["send", "3 Send"], ["invite", "4 Friend opens it"], ["score", "5 Score"], ["result", "6 Result"]].map(([k, t]) => {
      const b = button(t, () => { if (k === "pick" || k === "invite") mine = []; go(k); }); b.setAttribute("aria-pressed", k === step); return b;
    }));
    root.replaceChildren(bar, battle(), crews(), badge());
  }
  draw();
  if (!document.body.classList.contains("open")) document.getElementById("open").addEventListener("click", () => setTimeout(() => { openShow("countdown"); draw(); }, 400), { once: true });
})();
