"use strict";
// The panel on the profile and Top 10 pages: closing it, pulling it down on a phone, and keeping it
// above the keyboard. On the Top 10 page it is "apart": YouTube lets nothing cover its video, so the
// panel takes only the room beside or below it, and the video can still be used.
window.sheet = (() => {
  const box = document.getElementById("panel"), top = document.getElementById("ptop"), veil = document.getElementById("veil");
  const apart = box.classList.contains("apart"), low = () => innerWidth <= (apart ? 900 : 700);
  const touch = () => low() || matchMedia("(pointer:coarse)").matches; // a tablet, or a phone held sideways, has the same keyboard
  const rest = [...document.querySelectorAll("header, footer, #home, #page > :not(.stage), .check")];
  let back = null, was = 0;
  // As tall as the page's fixed layer. A phone's keyboard does not change it, but slides over it, and an
  // iPhone may also push the page up. So the panel is measured against the part that can really be seen.
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;box-sizing:border-box;padding-top:env(safe-area-inset-top);top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none"; document.body.append(probe);
  function fit() {
    if (!box.open) return;
    const all = probe.offsetHeight, v = window.visualViewport, seen = touch() && v && v.scale < 1.05 ? v : { height: all, offsetTop: 0 };
    const typing = all - seen.height > 100, below = typing ? Math.max(0, all - seen.offsetTop - seen.height) : 0;
    const most = seen.height - parseFloat(getComputedStyle(probe).paddingTop) - 8; // clear of the clock when opened from the home screen
    box.classList.toggle("typing", typing);
    box.style.marginBottom = low() && below ? below + "px" : "";
    box.style.marginTop = !low() && typing ? seen.offsetTop + "px" : "";
    box.style.maxHeight = typing ? (low() ? most : seen.height) + "px" : "";
    if (!apart) return;
    const screen = document.querySelector(".screen").getBoundingClientRect(), under = Math.max(0, screen.bottom);
    box.style.setProperty("--room", innerWidth - screen.right - 12 + "px");
    box.style.setProperty("--tall", Math.min(typing ? most : all * .92, all - below - under - (under && 8)) + "px");
    veil.style.setProperty("--under", under + "px");
  }
  // An iPhone scrolls the page behind a panel whatever its style says, and then the video slides back into
  // view and squashes the panel. So on a touch screen the page is pinned where it is until the panel closes.
  let pinned = null;
  function pin() {
    if (!touch() || pinned !== null) return;
    pinned = scrollY;
    Object.assign(document.body.style, { position: "fixed", top: -pinned + "px", left: 0, right: 0 });
  }
  function unpin(to) {
    if (pinned === null) return;
    const at = to ?? pinned; pinned = null;
    Object.assign(document.body.style, { position: "", top: "", left: "", right: "" });
    scrollTo({ top: at, behavior: "instant" });
  }
  // `from` is what was tapped. The page scrolls to its section first, so on a phone the panel has room to be tall.
  function open(from) {
    back = from; was = scrollY;
    if (low()) from.closest("section").scrollIntoView({ block: "start", behavior: "instant" });
    for (const el of rest) el.inert = true;
    veil.hidden = false; box.style.transform = ""; pin(); box.show(); fit();
  }
  // Closing goes back to where the page was, unless something was `done` that moves it on.
  function close(done) {
    if (!box.open) return;
    box.close(); tidy(done || !apart ? undefined : was);
  }
  function tidy(to) {
    box.classList.remove("typing"); unpin(to);
    if (!apart || veil.hidden) return;
    for (const el of rest) el.inert = false;
    veil.hidden = true;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }
  box.addEventListener("close", () => { if (!box.open) tidy(); }); // when the browser closed it
  // A finger anywhere but on a list that scrolls must not drag the page or push the panel away.
  for (const el of [box, veil]) el?.addEventListener("touchmove", e => {
    const list = e.target.closest(".pbody");
    if (!list || list.scrollHeight <= list.clientHeight) e.preventDefault();
  }, { passive: false });
  document.getElementById("shut").addEventListener("click", () => close());
  if (apart) {
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    veil.addEventListener("click", () => close());
    document.addEventListener("click", e => { const path = e.composedPath(); if (box.open && ![box, back, document.querySelector(".stage")].some(el => path.includes(el))) close(); }); // a tapped row may have left the page by now
    addEventListener("resize", fit); addEventListener("scroll", fit, { passive: true });
  }
  for (const e of ["resize", "scroll"]) window.visualViewport?.addEventListener(e, fit);
  // Closing puts the focus back on what opened the panel. The outline there is only for people using a keyboard.
  const tapped = on => document.documentElement.classList.toggle("tapped", on);
  addEventListener("pointerdown", () => tapped(true), true);
  addEventListener("keydown", e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) tapped(false); }, true);
  // On a phone it can be pulled down to close.
  let start = null;
  top.addEventListener("pointerdown", e => { if (low() && !e.target.closest("button")) { start = e.clientY; top.setPointerCapture(e.pointerId); box.style.transition = "none"; } });
  top.addEventListener("pointermove", e => { if (start !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - start)}px)`; });
  const letGo = e => {
    if (start === null) return;
    const far = e.type === "pointerup" && e.clientY - start > 90;
    start = null; box.style.transition = ""; box.offsetWidth; box.style.transform = "";
    if (far) close();
  };
  top.addEventListener("pointerup", letGo); top.addEventListener("pointercancel", letGo);
  return { open, close, pin };
})();
