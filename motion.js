// Movement tied to scrolling. Everything here is optional: without it the page is simply already in place.
import { reduced } from "./stage.js";
const $ = id => document.getElementById(id);

export function startMotion() {
  if (reduced.matches) return;
  document.documentElement.classList.add("moves");

  // The year's receipt feeds down from the first screen as you scroll to it.
  const year = $("year"), paper = $("receipt");
  let waiting = false;
  const feed = () => {
    waiting = false;
    const top = year.getBoundingClientRect().top / innerHeight;
    if (top > 1.2 || top < -3) return;
    const p = Math.min(1, Math.max(0, (.95 - top) / .7));
    paper.style.transform = p < 1 ? `translateY(${-62 * (1 - p) ** 1.6}%)` : "";
  };
  addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(feed); } }, { passive: true });
  feed();

  // These parts wait until they are on screen, then act once: strips get cut to length, the pen circles
  // the biggest cost, the monthly strips drop into place and the right card comes out of the wallet.
  const watch = new IntersectionObserver(seen => seen.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("seen"); watch.unobserve(e.target); }
  }), { threshold: .35 });
  for (const id of ["tapes", "leaks", "payBox"]) watch.observe($(id));
  watch.observe(document.querySelector(".wallet"));
}
