import { SIZE, unpack, fill } from "./nn.js";
import { averageSpot, crossing, describe, fit, HOLE, holeMask, PICTURES, sample } from "./spot.js";

const $ = (id) => document.getElementById(id);
const RED = "#c8102e", FIELD = "#bcbcbc", BIG = 512, hole = holeMask();
const field = $("field"), g = field.getContext("2d");
let eye = "right", spot, results = [], run = 0;

// ---------- pictures and the network's answers ----------
const canvas = (s) => Object.assign(document.createElement("canvas"), { width: s, height: s });
const css = (v) => { const c = Math.round((v + 1) * 127.5); return `rgb(${c},${c},${c})`; };
function holePath(c, k, cx, cy) { c.beginPath(); c.ellipse(cx, cy, HOLE.w / 2 * k, HOLE.h / 2 * k, 0, 0, Math.PI * 2); }

async function prepare(p) {
  const c = canvas(BIG), x = c.getContext("2d", { willReadFrequently: true });
  if (p.src) {
    const im = new Image(); im.src = p.src; await im.decode();
    x.drawImage(im, 0, 0, BIG, BIG);
    const d = x.getImageData(0, 0, BIG, BIG).data, b = BIG / SIZE;
    p.whole = new Float32Array(SIZE * SIZE);
    for (let i = 0; i < BIG * BIG; i++) p.whole[Math.floor(i / BIG / b) * SIZE + Math.floor((i % BIG) / b)] += (d[i * 4] / 127.5 - 1) / (b * b);
  } else {
    const d = x.createImageData(BIG, BIG), k = BIG / SIZE;
    for (let i = 0; i < BIG * BIG; i++) {
      const px = ((i % BIG) + 0.5) / k - 32, py = (Math.floor(i / BIG) + 0.5) / k - 32;
      const v = p.hidden?.(px, py) ? 40 : (p.f(px, py) + 1) * 127.5;
      d.data.set([v, v, v, 255], i * 4);
    }
    x.putImageData(d, 0, 0);
    p.whole = sample(p.f);
  }
  if (!p.hidden) { holePath(x, BIG / SIZE, BIG / 2, BIG / 2); x.fillStyle = RED; x.fill(); }
  p.canvas = c;
}

const ready = (async () => {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
  const [meta, bin, res] = await Promise.all([get("model/filler.json").then((r) => r.json()), get("model/filler.bin").then((r) => r.arrayBuffer()), get("train/results.json").then((r) => r.json())]);
  const w = unpack(meta, bin);
  $("score").textContent = `On ${res.patches} patches from ${res.held_out_photos} photographs it had never seen, its squared error was ${Math.round(res.less_error_than_diffusion[0] * 100)}% lower than letting the surrounding greys spread inward, and ${Math.round(res.less_error_than_flat[0] * 100)}% lower than one flat grey. Its doubt is learned too: it tends to be higher where its error is higher (rank correlation ${res.doubt_vs_real_error_rank_corr.toFixed(2)}).`;
  for (const p of PICTURES) {
    await prepare(p);
    p.net = fill(w, p.whole, hole);
    p.says = describe(p.ask, p.net.guess, p.whole, hole);
    await new Promise((r) => setTimeout(r));
  }
  $("status").textContent = "";
})();
ready.catch(() => { $("status").textContent = "The network didn’t load. Check your connection and reload the page."; });

// ---------- the test area ----------
function clear() {
  const r = devicePixelRatio || 1, W = field.clientWidth, H = field.clientHeight;
  if (field.width !== Math.round(W * r) || field.height !== Math.round(H * r)) { field.width = Math.round(W * r); field.height = Math.round(H * r); }
  g.setTransform(r, 0, 0, r, 0, 0);
  g.fillStyle = FIELD; g.fillRect(0, 0, W, H);
  const dir = eye === "right" ? 1 : -1, x = dir > 0 ? Math.max(24, W * 0.1) : W - Math.max(24, W * 0.1), y = H * 0.48;
  g.strokeStyle = "#000"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.moveTo(x, y - 11); g.lineTo(x, y + 11); g.stroke();
  return { W, H, x, y, dir, reach: W - Math.max(24, W * 0.1) - 12 };
}
function dot(f, dist, dy) { g.fillStyle = RED; g.beginPath(); g.arc(f.x + f.dir * dist, f.y + dy, 7, 0, Math.PI * 2); g.fill(); }

const say = (t) => { $("say").textContent = t; };
/** Show buttons and wait for one. */
function choose(opts) {
  return new Promise((done) => {
    $("choices").replaceChildren(...opts.map(([value, label], i) => {
      const b = document.createElement("button"); b.textContent = label; if (opts.length === 1) b.className = "main";      // answers all look alike, so none is suggested
      b.onclick = () => { $("choices").replaceChildren(); done(value); };
      return b;
    }));
    if (opts.length === 1) $("choices").firstChild.focus({ preventScroll: true });
  });
}
/** Slide the dot; returns where it was at the two presses, or null if it arrived without both. */
function slide(place, from, to, speed, words) {
  return new Promise((done) => {
    const me = run, marks = []; let start;
    const at = (t) => from + speed * (t - start) / 1000;
    const press = (e) => {
      if (e.type === "keydown" && (e.code !== "Space" || e.repeat)) return;
      if (e.type === "pointerdown" && e.target.id === "quit") return;
      e.preventDefault();
      if (start === undefined) return;
      marks.push(at(performance.now()));
      if (marks.length === 2) end(marks); else say(words[1]);
    };
    const end = (v) => { removeEventListener("keydown", press, true); $("stage").removeEventListener("pointerdown", press); done(v); };
    addEventListener("keydown", press, true); $("stage").addEventListener("pointerdown", press);
    say(words[0]);
    requestAnimationFrame(function tick(t) {
      if (me !== run) return end(null);
      if (marks.length === 2) return;
      start ??= t;
      const p = at(Math.max(t, start));
      if (p > to) return end(null);
      place(clear(), p); requestAnimationFrame(tick);
    });
  });
}

/** Half the height free around the spot. */
const room = (f) => Math.min(f.y + spot.dy, f.H - f.y - spot.dy) - 4;
/** Phones pack more CSS pixels into a centimetre and are held closer; together that acts like 42 cm. */
const cm = () => (Math.min(innerWidth, innerHeight) < 500 ? 42 : 50);

async function find(me) {
  const guess = averageSpot(cm());
  for (let tries = 0; ; tries++) {
    clear();
    say(`${tries ? "That didn’t catch it. Move a little closer to the screen. " : ""}Cover your ${eye === "right" ? "left" : "right"} eye and look at the cross. A red dot will slide away from it. Press the space bar or tap when it vanishes, and again when it comes back.`);
    await choose([["go", "Ready"]]); if (me !== run) return;
    const f = clear();
    const a = await slide((f, p) => dot(f, p, guess.dy), 120, f.reach, 55, ["Eyes on the cross. Press when the dot vanishes.", "Eyes on the cross. Press when it comes back."]);
    if (me !== run) return;
    const h = a && crossing(a[0], a[1], 55);
    if (!h || h.len < 30) continue;
    const top = Math.max(-f.y + 10, guess.dy - 230), end = Math.min(f.H - f.y - 10, guess.dy + 260);
    say("Now the same thing from top to bottom."); clear();
    await choose([["go", "Ready"]]); if (me !== run) return;
    const b = await slide((f, p) => dot(f, h.mid, p), top, end, 45, ["Eyes on the cross. Press when the dot vanishes.", "Eyes on the cross. Press when it comes back."]);
    if (me !== run) return;
    const v = b && crossing(b[0], b[1], 45);
    if (!v || v.len < 30) continue;
    spot = { dist: h.mid, dy: v.mid, w: h.len, h: v.len };
        say("There is a big red dot on the screen now. Looking only at the cross, can you see it?");
    const watch = new ResizeObserver(() => { const c = clear(); holePath(g, fit(spot, room(c)), c.x + c.dir * spot.dist, c.y + spot.dy); g.fillStyle = RED; g.fill(); });
    watch.observe(field);
    const seen = await choose([["no", "No, it’s gone"], ["yes", "Yes, I see it"]]); watch.disconnect();
    if (seen === "no" || me !== run) return;
  }
}

const ASK = {
  pattern: ["Eyes on the cross. What fills the spot?", [["through", "The pattern carries on"], ["gap", "A gap or a blur"], ["dot", "A red dot"]]],
  bar: ["Eyes on the cross. Does the bar run through the spot?", [["through", "Yes, one whole bar"], ["gap", "No, it stops or has a gap"], ["dot", "I see a red dot"]]],
  secret: ["Eyes on the cross. Is anything hiding in these stripes?", [["through", "No, just stripes"], ["gap", "A gap or a blur"], ["dot", "Yes, something is there"]]],
};
const WORDS = { through: { pattern: "the pattern carrying on", bar: "one whole bar", secret: "just stripes" }, gap: { pattern: "a gap or a blur", bar: "a bar that doesn’t run through", secret: "a gap or a blur" }, dot: { pattern: "the red dot", bar: "the red dot", secret: "the hidden shape" } };

async function trial(i, me) {
  const p = PICTURES[i];
  document.body.style.overflow = "hidden"; $("page").hidden = true; $("stage").hidden = false;
  const draw = () => { const f = clear(), k = fit(spot, room(f)), s = SIZE * k; g.drawImage(p.canvas, f.x + f.dir * spot.dist - s / 2, f.y + spot.dy - s / 2, s, s); };
  const watch = new ResizeObserver(draw); watch.observe(field);      // the answer buttons change its height too
  say(ASK[p.ask][0]);
  const saw = await choose(ASK[p.ask][1]);
  watch.disconnect();
  if (me !== run) return;
  results[i] = saw; reveal(i);
}

// ---------- results ----------
const outline = (c, k) => { holePath(c, k, 32 * k, 32 * k); c.lineWidth = 2; c.strokeStyle = RED; c.stroke(); };
function paint(id, label, colour, ring) {
  const s = canvas(SIZE), x = s.getContext("2d"), d = x.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) d.data.set([...colour(i), 255], i * 4);
  x.putImageData(d, 0, 0);
  const c = $(id).getContext("2d"); c.imageSmoothingEnabled = true; c.drawImage(s, 0, 0, 256, 256);
  if (ring) outline(c, 4);
  $(id).setAttribute("aria-label", label);
}
function show(id) {
  $("stage").hidden = true; $("page").hidden = false; document.body.style.overflow = "";
  for (const s of ["intro", "reveal", "end"]) $(s).hidden = s !== id;
  $("about").hidden = id === "reveal"; scrollTo(0, 0);
}
function reveal(i) {
  const p = PICTURES[i], you = results[i], both = WORDS[p.says][p.ask];
  $("count").textContent = `Picture ${i + 1} of ${PICTURES.length}`; $("pic-name").textContent = p.name;
  $("c-real").getContext("2d").drawImage(p.canvas, 0, 0, 256, 256); $("c-real").setAttribute("aria-label", p.name);
  $("t-real").textContent = p.hidden ? "A dark diamond sat in your blind spot." : "A red dot sat in your blind spot.";
  const grey = (v) => { const c = (v + 1) * 127.5; return [c, c, c]; };
  paint("c-net", `The network painted ${both}`, (j) => grey(p.net.guess[j]), true);
  $("t-net").textContent = `It saw everything outside the ring, and painted ${both}.`;
  const inside = p.net.doubt.filter((_, j) => hole[j]), mean = inside.reduce((a, b) => a + b, 0) / inside.length;
  paint("c-doubt", "Map of the network’s doubt", (j) => { if (!hole[j]) return grey(p.whole[j] * 0.25 + 0.6); const t = Math.min(1, p.net.doubt[j] / 0.6); return [255 - 235 * t, 255 - 200 * t, 255 - 110 * t]; }, true);
  $("t-doubt").textContent = `Bluer is less sure. On average it expected to be off by ${Math.round(mean * 50)}% of the range from black to white.`;
  const verb = p.hidden ? "reported" : "saw";
  $("verdict").textContent = you === "dot"
    ? `You ${verb} ${WORDS.dot[p.ask]}, so it was outside your blind spot. Your head or eye may have moved.`
    : you === p.says ? `You ${verb} ${WORDS[you][p.ask]}. So did the network.${p.hidden ? " Neither of you could know about the diamond." : ""}`
    : `You ${verb} ${WORDS[you][p.ask]}. The network painted ${both}.`;
  $("next").textContent = i + 1 < PICTURES.length ? "Next picture" : "See all your answers";
  $("next").onclick = () => (i + 1 < PICTURES.length ? trial(i + 1, run) : finish());
  show("reveal"); $("next").focus({ preventScroll: true });
}
function finish() {
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  $("rows").replaceChildren(...PICTURES.map((p, i) => {
    const tr = document.createElement("tr");
    tr.append(...[p.name, cap(WORDS[results[i]][p.ask]), cap(WORDS[p.says][p.ask])].map((t, j) => { const c = document.createElement(j ? "td" : "th"); if (!j) c.scope = "row"; c.textContent = t; return c; }));
    return tr;
  }));
  const used = PICTURES.map((p, i) => [results[i], p.says]).filter(([a]) => a !== "dot"), same = used.filter(([a, b]) => a === b).length;
  $("tally").textContent = used.length ? `You and the network gave the same answer on ${same} of ${used.length} picture${used.length > 1 ? "s" : ""}${used.length < PICTURES.length ? " (the ones where the spot was in place)" : ""}.` : "The spot was never in place, so there is nothing to compare. Try again a little closer to the screen.";
  show("end");
}

async function begin(average) {
  const me = ++run; results = []; eye = document.querySelector("input[name=eye]:checked").value;
  $("start").disabled = $("average").disabled = true;
  try { await ready; } catch { return; } finally { $("start").disabled = $("average").disabled = false; }
  document.body.style.overflow = "hidden"; $("page").hidden = true; $("stage").hidden = false;
  if (average) { const f = clear(); spot = averageSpot(cm()); const s = Math.min(1, (f.reach - 20) / (spot.dist + spot.w)); for (const k in spot) spot[k] *= s; }
  else await find(me);
  if (me === run) trial(0, me);
}
$("start").onclick = () => begin(false);
$("average").onclick = () => begin(true);
$("again").onclick = () => show("intro");
$("quit").onclick = () => { run++; $("choices").replaceChildren(); show("intro"); };
