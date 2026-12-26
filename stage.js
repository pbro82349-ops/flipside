// The first screen: a huge card that turns over, and the receipt that feeds out of the
// black stripe on its back.
// It is all HTML and SVG moved with CSS 3D transforms. Every pose is worked out from one number,
// the time in seconds, so any moment of the flip can be drawn on its own.
import { ART, ART_FOR, artSvg, chipSvg, dotNumber } from "./art.js";

const $ = id => document.getElementById(id);
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = v => Math.min(1, Math.max(0, v));
const part = (t, from, to) => clamp((t - from) / (to - from));
const smooth = x => x * x * (3 - 2 * x);
const div = (cls, ...kids) => { const n = document.createElement("div"); n.className = cls; n.append(...kids); return n; };

// Which drawing a card gets. Cards you add yourself take the next free one.
export const artFor = (card, i) => card.art || ART_FOR[card.name] || Object.keys(ART)[i % 5];

// One card with a front and a back, used on the first screen, in the wallet and in the form.
export function drawCard(card, i, backWords = []) {
  const key = artFor(card, i), art = ART[key];
  const front = div("face front", artSvg(key), chipSvg(), div("cardname", card.name), div("bevel"));
  const back = div("face back", artSvg(key), div("stripe"), div("sign"), ...backWords, div("bevel"));
  front.style.color = back.style.color = art.ink;
  back.style.backgroundColor = art.bg;
  const n = div("card", front, back);
  n.style.setProperty("--edge", art.edge);
  return n;
}

// Seconds: draw back, throw, land. EDGE is when the card is edge-on, so the words and number change there.
const DURATION = 3.8, WIND = .38, FLIP_END = 1.12, EDGE = .825, FEED = [1.22, 3.1];
const PIECES = 40, LAYERS = 9;

// Paper colour for a piece turned by this many degrees, lit from above. The back of the paper gets one soft highlight.
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t))).join(" ")})`;
const facing = (deg, light) => Math.cos((deg - light) * Math.PI / 180);
const frontTone = deg => mix([255, 255, 255], [150, 92, 112], Math.max(0, .82 - facing(deg, 35)) * .42);
const backTone = deg => { const f = facing(deg + 180, 42); return mix([255, 252, 252], [132, 74, 98], .13 + .72 * ((1 - f) / 2) - .16 * Math.max(0, f) ** 24); };

// onTally(0..1, turned) sets the big number. It starts to climb once the card has turned past its edge. onSeek(over) is only for filming.
export function makeStage({ onTally, onSeek }) {
  let card = null, shadow, chain, rest, cast, pieces = [], time = 0, run = 0, px = 0, py = 0, tx = 0, ty = 0, easing = false;

  function pose() {
    if (!card) return;
    // The card: draw back slowly, throw it over, arrive still moving, then rock to a stop.
    const wind = smooth(part(time, 0, WIND)), turn = part(time, WIND, FLIP_END), after = Math.max(0, time - FLIP_END);
    const land = Math.exp(-after * 7) * Math.sin(after * 15);
    const spin = turn < 1 ? -28 * wind + 208 * smooth(turn) + 150 * (turn ** 3 - turn ** 2) : 180 + 13.5 * land;
    const lift = turn < 1 ? Math.sin(Math.PI * turn) - .3 * wind * (1 - turn) ** 2 : -.3 * land;
    const calm = 1 - smooth(turn);
    card.style.transform = `translate(${4.5 * calm}%, ${18 * calm - 5 * lift}%) scale(${1 + .17 * calm}) translateZ(${130 * lift}px) rotateZ(${-9 * calm - 2.4 * land}deg) rotateX(${10 * calm + 7 * Math.sin(Math.PI * turn) - py * 7}deg) rotateY(${spin + 13 * calm + px * 10}deg)`;
    card.style.setProperty("--sheen", `${50 + px * 38 + (spin % 180) * .5}%`);
    // Two shadows: a wide soft one, and a tight dark one that fades as the card leaves the page.
    const up = Math.max(0, lift), wide = Math.max(.1, Math.abs(Math.cos((spin + 13 * calm) * Math.PI / 180)));
    shadow.style.transform = `translate(${4.5 * calm}%, ${5 + 18 * calm + 14 * up}%) rotateZ(${-9 * calm}deg) scale(${(1 + .15 * calm) * wide}, ${1 + .15 * calm - .1 * up})`;
    shadow.firstChild.style.opacity = .5 - .22 * up;
    shadow.lastChild.style.opacity = .6 * (1 - up) ** 2;

    // The receipt: a chain of short pieces. It shoots out curled up like a spring, then unrolls and hangs.
    const still = time >= DURATION, out = part(time, ...FEED), eased = 1 - (1 - out) ** 1.7;
    rest.style.visibility = still ? "visible" : "hidden";
    chain.style.visibility = cast.style.visibility = !still && time > FEED[0] ? "visible" : "hidden";
    if (still) return;
    chain.style.transform = `translateY(${-101 * (1 - eased)}%)`;
    // Where each piece ends up (y down, z toward you) is added up on the way, to place the roll's shadow.
    const size = chain.clientHeight / PIECES;
    let total = 0, y = -1.01 * (1 - eased) * chain.clientHeight, z = 0, low = 0, near = 0;
    pieces.forEach((p, i) => {
      const tip = i / (PIECES - 1), open = smooth(part(time, 1.9 + tip * .95, 2.75 + tip * .95));
      const free = part(i / PIECES - (1 - eased), 0, .1);   // a piece can only bend once it is out of the slot
      const lean = tip < .2 ? 3.2 : -1, curl = 17.5 * smooth(part(tip, .34, .62)) * (1 - open);
      const sway = 2.4 * Math.sin(time * 8 - tip * 10) * part(time, 1.7, 2.3);
      const bend = free * (curl + (lean + sway) * (1 - smooth(part(time, 2.7, DURATION - .04))));
      const from = total;
      total += bend;
      p.style.transform = `rotateX(${bend}deg)`;
      // Each piece shades from its neighbour's tone to its own, so the joins don't show.
      const [print, blank] = p.children, a = i ? (from + total) / 2 - bend / 2 : total, b = total + bend / 2;
      print.style.backgroundImage = `linear-gradient(${frontTone(a)}, ${frontTone(b)})`;
      blank.style.backgroundImage = `linear-gradient(${backTone(b)}, ${backTone(a)})`;
      y += size * Math.cos(total * Math.PI / 180); z += size * Math.sin(total * Math.PI / 180);
      if (y > low) { low = y; near = z; }
    });
    const away = clamp(near / (chain.clientHeight * .15));
    cast.style.transform = `translateY(${low - (.05 - .035 * away) * chain.clientHeight}px) scaleX(${1 + .08 * away})`;
    cast.style.opacity = .75 * part(low, 8, 60) * away ** .5;
  }
  function show(t) {
    time = t;
    pose();
    onTally(smooth(part(t, EDGE, FEED[1])), t >= EDGE);
  }

  function draw(wallet, name, costs, total, after) {
    card = drawCard(wallet.cards[0], 0);
    card.querySelector(".chip").after(div("digits", "0000 2048 1024 0000"), div("grain"), div("foil"));
    // The raised digits show from behind, pressed in and the wrong way round.
    card.querySelector(".back").append(div("digits pressed", "0000 2048 1024 0000"), div("grain"));
    // Layers of card stacked in depth give it a real, coloured edge.
    for (let i = 0; i < LAYERS; i++) {
      const l = div(i === 0 || i === LAYERS - 1 ? "core rim" : "core");
      l.style.transform = `translateZ(${(i - (LAYERS - 1) / 2) * 2}px)`;
      card.prepend(l);
    }
    card.classList.add("thick");
    shadow = div("shade", div("far"), div("close"));
    cast = div("cast");
    chain = div("chain");
    pieces = [];
    // Each cost is [what, how much, a short reason].
    const row = (a, b) => div("row", div("", a), div("", b));
    const print = () => div("paper roll", div("shop", "Flipside"), div("", name), div("rule"),
      ...costs.flatMap(([a, b, why]) => [row(a, b), ...(costs.length < 4 ? [div("because", why)] : [])]), div("rule"),
      div("sum", "You pay your cards"), dotNumber(total), div("rule"), ...after.map(r => row(...r)), div("rule"), div("more", "The rest is below"));
    let into = chain;
    for (let i = 0; i < PIECES; i++) {
      const page = print();
      page.style.top = `calc((100% - 1px) * ${-i})`;   // each piece is 1px too long, so no gap opens when it bends
      const p = div("piece", div("print", page), div("blank"));
      into.append(p);
      pieces.push(p);
      into = p;
    }
    $("stage").replaceChildren(shadow, div("holder", card), div("chute", rest = div("rest", print()), cast, chain));
    pose();
  }
  // Forward takes DURATION. Backward pulls the receipt in quickly, then turns the card over.
  function play(back = false) {
    const mine = ++run, end = back ? 0 : DURATION;
    if (reduced.matches) return show(end);
    let last = null;
    const step = now => {
      if (mine !== run) return;
      const passed = (now - (last ?? now)) / 1000;
      last = now;
      show(back ? Math.max(0, time - passed * (time > FEED[0] ? 4.5 : 1.5)) : Math.min(DURATION, time + passed));
      if (time !== end) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function reset() { run++; show(0); }

  // The card leans toward the pointer and the light moves across the foil. It stops drawing once it catches up.
  const follow = () => {
    px += (tx - px) * .12; py += (ty - py) * .12;
    pose();
    easing = Math.abs(tx - px) + Math.abs(ty - py) > .004;
    if (easing) requestAnimationFrame(follow);
  };
  $("start").addEventListener("pointermove", e => {
    if (reduced.matches || e.pointerType === "touch") return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
    if (!easing) { easing = true; requestAnimationFrame(follow); }
  });
  // For filming: show one exact moment. Nothing on the page calls this.
  window.__scene = { duration: DURATION, seek(t) { run++; onSeek(t > 0); show(Math.min(Math.max(0, t), DURATION)); } };
  return { draw, play, reset };
}
