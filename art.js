// The drawings: each made-up card's artwork, the chip, and the dot-matrix numbers on the receipt.
// Every shape is an SVG path in an 856 × 540 box, the shape of a real card.

export const W = 856, H = 540;
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const half = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`;                       // flat side down
const arch = (x, y, r, w) => `M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0h${-w}a${r - w} ${r - w} 0 0 0 ${-2 * (r - w)} 0z`;

// ink = lettering colour, edge = the coloured core you see along the side of the card
export const ART = {
  cherry: { bg: "#4a0b22", ink: "#fff3ea", edge: "#ff5a36", shapes: [
    [disc(842, 116, 214), "#ff9cc2"], [disc(640, 398, 236), "#f5273f"], ["M404 398a236 236 0 0 0 472 0z", "#b60d33"], [half(842, 330, 214), "#ffd9c2"]] },
  sun: { bg: "#ffcf2b", ink: "#430a1e", edge: "#ff6a1a", shapes: [
    [disc(700, 270, 250), "#ff6a1a"], ["M700 20a250 250 0 0 1 0 500z", "#ffeccb"], ["M856 270v270H586a270 270 0 0 1 270-270z", "#00695c"], [disc(700, 270, 74), "#e0185e"]] },
  bay: { bg: "#004d43", ink: "#fff3ea", edge: "#8fe3c0", shapes: [
    [disc(656, 196, 150), "#ff6a35"], [arch(560, 540, 210, 70), "#8fe3c0"], [arch(840, 540, 250, 84), "#ffe3bd"], [half(840, 540, 122), "#0a8f78"], [half(560, 540, 96), "#e0185e"]] },
  egg: { bg: "#ff6d4d", ink: "#430a1e", edge: "#ffd23e", shapes: [
    ["M470 540C420 380 520 330 590 220C660 90 800 40 900 110V540z", "#fff3e4"], [disc(716, 344, 126), "#ffc21f"], ["M590 344a126 126 0 0 0 252 0z", "#ff9d00"]] },
  slope: { bg: "#c6b5ff", ink: "#210f4d", edge: "#3b2be0", shapes: [
    ["M430 540L700 0H856V540z", "#3b2be0"], ["M620 540L856 68V540z", "#ff9cc2"], [disc(716, 150, 92), "#ffd23e"]] },
};
export const ART_FOR = { "Starter card": "cherry", "Food card": "egg", "Student card": "sun", "Travel card": "bay", "Cash card": "slope" };

const NS = "http://www.w3.org/2000/svg";
export const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  n.append(...kids);
  return n;
};

// The artwork as SVG.
export function artSvg(key) {
  const a = ART[key];
  return svg("svg", { class: "art", viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" },
    svg("rect", { width: W, height: H, fill: a.bg }), ...a.shapes.map(([d, fill]) => svg("path", { d, fill })));
}
// Contact lines on a chip, in a 120 × 92 box.
export const CHIP_LINES = "M0 31h38v-31M0 61h38v31M0 46h38M120 31H82V0M120 61H82v31M120 46H82M38 20q22 -9 44 0v52q-22 9 -44 0z";
// Each pad on the chip is cut in: a dark groove with a light line just under it, over a gold sheen.
let chips = 0;
export function chipSvg() {
  const id = `gold${chips++}`, line = (stroke, y) => svg("path", { d: CHIP_LINES, transform: `translate(${y} ${y})`, fill: "none", stroke, "stroke-width": 2.6 });
  return svg("svg", { class: "chip", viewBox: "0 0 120 92", "aria-hidden": "true" },
    svg("linearGradient", { id, x1: 0, y1: 0, x2: 1, y2: 1 }, ...[[0, "#fff0c4"], [.28, "#e3b964"], [.5, "#f7dd9c"], [.72, "#c8933f"], [1, "#edcb83"]].map(([offset, c]) => svg("stop", { offset, "stop-color": c }))),
    svg("rect", { width: 120, height: 92, rx: 16, fill: "#5e3c10" }), svg("rect", { x: 1, y: 1, width: 118, height: 89, rx: 15, fill: "#fff3cf" }),
    svg("rect", { x: 2, y: 2.4, width: 116, height: 87, rx: 14, fill: `url(#${id})` }),
    line("#fff6d8", 1.8), line("#7a5218", 0));
}

// Receipt numbers, 5 dots wide and 7 tall, like a cheap thermal printer.
const DOTS = {
  0: "01110 10001 10011 10101 11001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 00110 01000 10000 11111",
  3: "11111 00010 00100 00010 00001 10001 01110", 4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110",
  6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000", 8: "01110 10001 10001 01110 10001 10001 01110",
  9: "01110 10001 10001 01111 00001 00010 01100", $: "00100 01111 10100 01110 00101 11110 00100", ".": "0 0 0 0 0 0 1", ",": "00 00 00 00 00 01 10",
};
export function dotNumber(text) {
  let d = "";
  let x = 0;
  for (const ch of text) {
    const rows = (DOTS[ch] || DOTS[0]).split(" ");
    rows.forEach((row, y) => [...row].forEach((on, i) => { if (on === "1") d += `M${x + i + .04} ${y + .04}h.92v.92h-.92z`; }));
    x += rows[0].length + 1;
  }
  return svg("svg", { class: "dots", viewBox: `0 0 ${x - 1} 7`, "aria-hidden": "true" }, svg("path", { d }));
}
