// The site used to live at another address. A browser keeps saved votes and names for one address only, so
// the old one sends people here and hands over what that browser had saved. The part after the # never
// reaches a server, and it is only accepted once, and only straight from the old address.
(() => {
  const OLD = "nxt-up-seven.vercel.app", NEW = "https://nxxtup.vercel.app", MARK = "#move=";
  if (location.hostname === OLD) {
    const had = {};
    try { for (const k of Object.keys(localStorage)) if (k.startsWith("nxtup.")) had[k] = localStorage.getItem(k); } catch {}
    location.replace(NEW + location.pathname + location.search + MARK + encodeURIComponent(JSON.stringify({ had, hash: location.hash })));
    return;
  }
  if (!location.hash.startsWith(MARK)) return;
  let sent = {};
  try { sent = JSON.parse(decodeURIComponent(location.hash.slice(MARK.length))); } catch {}
  const hash = /^#[\w-]{1,40}$/.test(sent.hash) ? sent.hash : "";
  history.replaceState(null, "", location.pathname + location.search + hash);
  try {
    if (document.referrer !== `https://${OLD}/` || localStorage.getItem("nxtup.moved") || !sent.had?.["nxtup.voter"]) return;
    // Anyone who has already voted or given a name here keeps what they have here.
    const used = localStorage.getItem("nxtup.name") || Object.keys(JSON.parse(localStorage.getItem("nxtup.votes")) || {}).length;
    // Their votes from the old address are joined to these, so nobody counts as two fans.
    if (used && sent.had["nxtup.voter"] !== localStorage.getItem("nxtup.voter")) localStorage.setItem("nxtup.was", sent.had["nxtup.voter"]);
    if (!used) for (const [k, v] of Object.entries(sent.had)) if (/^nxtup\.[a-z]+$/.test(k) && typeof v === "string") localStorage.setItem(k, v);
    localStorage.setItem("nxtup.moved", "true");
  } catch {}
})();
// An iPhone keeps a home screen app's storage apart from Safari's, but copies cookies across when the app
// is added. So someone who has voted or signed up gets their code in a cookie, and the app starts as them.
(() => {
  const read = k => { try { return JSON.parse(localStorage.getItem("nxtup." + k)); } catch { return null; } };
  const put = (text, seconds) => { document.cookie = `nxtup_me=${text};path=/;max-age=${seconds};samesite=strict;secure`; };
  const found = document.cookie.match(/(?:^|;\s*)nxtup_me=([0-9a-f-]{36})\.([01])(?:;|$)/);
  if (found && !read("voter")) try {
    localStorage.setItem("nxtup.voter", JSON.stringify(found[1]));
    if (found[2] === "1") localStorage.setItem("nxtup.fan", "true");
    localStorage.setItem("nxtup.arrived", "true"); // their name is fetched once, see app.js
  } catch {}
  let last = null;
  window.carry = () => {
    const voter = read("voter"), used = read("fan") || read("name") || Object.values(read("votes") || {}).includes("keep") || read("arrived");
    const text = voter && used ? `${voter}.${read("fan") ? 1 : 0}` : "";
    if (text === last) return;
    last = text;
    if (text) put(text, 604800); else if (document.cookie.includes("nxtup_me=")) put("", 0);
  };
  carry();
})();
