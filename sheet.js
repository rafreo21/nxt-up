"use strict";
// The panel on the profile and Top 10 pages: closing it, pulling it down on a phone, and keeping it
// above the keyboard. On the Top 10 page it is "apart": YouTube lets nothing cover its video, so the
// panel takes only the room beside or below it, and the video can still be used.
window.sheet = (() => {
  const box = document.getElementById("panel"), top = document.getElementById("ptop"), veil = document.getElementById("veil");
  const apart = box.classList.contains("apart"), low = () => innerWidth <= (apart ? 900 : 700);
  const rest = [...document.querySelectorAll("header, footer, #home, #page > :not(.stage), .check")];
  let back = null, was = null;
  function fit() {
    if (!box.open) return;
    const v = window.visualViewport, keys = low() && v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0;
    box.style.marginBottom = keys ? keys + "px" : "";
    if (!apart) return;
    const screen = document.querySelector(".screen").getBoundingClientRect(), under = Math.max(0, screen.bottom);
    box.style.setProperty("--room", innerWidth - screen.right - 12 + "px");
    box.style.setProperty("--tall", Math.min(innerHeight * .92, innerHeight - under - (under && 8)) - keys + "px");
    veil.style.setProperty("--under", under + "px");
  }
  // `from` is what was tapped. The page scrolls to its section first, so on a phone the panel has room to be tall.
  function open(from) {
    back = from; was = scrollY;
    if (low()) { from.closest("section").scrollIntoView({ block: "start", behavior: "instant" }); document.documentElement.style.overflow = "hidden"; }
    for (const el of rest) el.inert = true;
    veil.hidden = false; box.style.transform = ""; box.show(); fit();
  }
  // Closing goes back to where the page was, unless something was `done` that moves it on.
  function close(done) { if (done) was = null; if (box.open) box.close(); }
  box.addEventListener("close", () => {
    if (!apart) return;
    for (const el of rest) el.inert = false;
    veil.hidden = true; document.documentElement.style.overflow = "";
    if (was !== null && low()) scrollTo({ top: was, behavior: "instant" });
    if (back?.isConnected) back.focus({ preventScroll: true });
  });
  document.getElementById("shut").addEventListener("click", () => close());
  if (apart) {
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    veil.addEventListener("click", () => close());
    document.addEventListener("click", e => { const path = e.composedPath(); if (box.open && ![box, back, document.querySelector(".stage")].some(el => path.includes(el))) close(); }); // a tapped row may have left the page by now
    addEventListener("resize", fit); addEventListener("scroll", fit, { passive: true });
  }
  for (const e of ["resize", "scroll"]) window.visualViewport?.addEventListener(e, fit);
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
  return { open, close };
})();
