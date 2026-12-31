// Records the demo: the real app, timed to work/timeline.json, with cards drawn in the page.
// Needs the app served at BASE. Frames come from Chrome's screencast.
// Writes work/frames/*.jpg, work/frames.txt (ffmpeg concat list) and ../screenshots/*.png.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:8766/';
const tl = JSON.parse(readFileSync('work/timeline.json', 'utf8'));
const S = Object.fromEntries(tl.scenes.map((s) => [s.scene, s]));
const cards = JSON.parse(readFileSync('cards.json', 'utf8'));
const W = 1280, H = 720, DPR = 1.5;
rmSync('work/frames', { recursive: true, force: true });
mkdirSync('work/frames', { recursive: true }); mkdirSync('../screenshots', { recursive: true });

const b = await chromium.launch({ channel: 'chrome' });
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, colorScheme: 'light' });
const p = await c.newPage(), cdp = await c.newCDPSession(p), frames = [];
cdp.on('Page.screencastFrame', (f) => {
  const file = `frames/${String(frames.length).padStart(5, '0')}.jpg`;
  writeFileSync(`work/${file}`, Buffer.from(f.data, 'base64')); frames.push([f.metadata.timestamp, file]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(base); await p.waitForFunction(() => document.getElementById('status').textContent === '');
await p.addStyleTag({ content: `
  main { padding-top: 34px !important; padding-bottom: 150px !important; }
  #bar { padding-bottom: 96px !important; }
  #reveal .acts { visibility: hidden; }
  #cap { position: fixed; z-index: 30; left: 50%; bottom: 18px; transform: translateX(-50%); width: max-content; max-width: 1060px; background: #111; color: #fff; font: 600 23px/1.35 Atkinson, sans-serif; padding: 8px 20px; text-align: center; text-wrap: balance; }
  #cap:empty { display: none; }
  #card { position: fixed; inset: 0; z-index: 20; background: #fff; color: #111; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding: 40px 90px 110px; }
  #card h1 { font-size: 150px; } #card .sub { font-size: 42px; line-height: 1.25; max-width: 24em; } #card .by { font-size: 28px; }
  #card .row { font-size: 40px; line-height: 1.25; opacity: 0; transition: opacity .35s; max-width: 26em; } #card .row.on { opacity: 1; }
  .hl { outline: 4px solid #c8102e; outline-offset: 5px; }` });
const card = (html) => p.evaluate((h) => { document.getElementById('card')?.remove(); const d = document.createElement('div'); d.id = 'card'; d.innerHTML = h; document.body.append(d); }, html);
const drop = () => p.evaluate(() => document.getElementById('card')?.remove());
const rows = (items) => items.map((t) => `<div class="row">${t}</div>`).join('');
const on = (i) => p.evaluate((k) => document.querySelectorAll('#card .row')[k]?.classList.add('on'), i);
const click = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel);
const answer = (n) => p.evaluate((k) => document.querySelectorAll('#choices button')[k].click(), n);
const hl = (sel) => p.evaluate((q) => { document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl')); if (q) document.querySelector(q).classList.add('hl'); }, sel);
const shot = async (name) => {
  await p.evaluate(() => { document.getElementById('cap').style.visibility = 'hidden'; });
  await p.screenshot({ path: `../screenshots/${name}.png` });
  await p.evaluate(() => { document.getElementById('cap').style.visibility = ''; });
};
const caps = [];
for (const s of tl.scenes) for (const l of s.lines) {
  const parts = l.text.match(/[^.?!]+[.?!]+(\s|$)/g)?.map((x) => x.trim()) ?? [l.text], merged = [];
  for (const x of parts) (merged.length && (merged.at(-1) + x).length < 90) ? merged.push(merged.pop() + ' ' + x) : merged.push(x);
  const total = merged.join('').length; let t = l.start;
  for (const x of merged) { const d = (l.end - l.start) * x.length / total; caps.push({ a: t, z: t + d, x }); t += d; }
}
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'cap'; document.body.append(d); });

let t0 = 0;
const at = async (t) => { const w = t0 + t * 1000 - performance.now(); if (w > 0) await p.waitForTimeout(w); };
const line = (scene, i) => S[scene].lines[i].start;
await card('<h1>Blind Guess</h1><div class="sub">Your brain and a neural network fill in the same hole.</div><div class="by">Aayush Shah</div>');
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * DPR, maxHeight: H * DPR });
await p.waitForTimeout(400);
t0 = performance.now(); const wall0 = Date.now() / 1000;
await p.evaluate((list) => {
  const el = document.getElementById('cap'), s = performance.now();
  setInterval(() => { const t = (performance.now() - s) / 1000, k = list.find((q) => t >= q.a && t < q.z + 0.15), x = k ? k.x : ''; if (el.textContent !== x) el.textContent = x; }, 60);
}, caps);

// try it: a still cross and dot the viewer can use on their own screen
await at(S.try.start);
await card('<svg viewBox="0 0 1100 480" style="width:100%"><path d="M178 240h44M200 218v44" stroke="#111" stroke-width="6"/><circle cx="800" cy="246" r="34" fill="#c8102e"/></svg>');

await at(S.problem.start); await card(rows(cards.problem));
for (let i = 0; i < 2; i++) { await at(line('problem', i)); await on(i); }

await at(S.find.start); await drop(); await shot('00-title');
await at(line('find', 0) + 1.2); await click('#start');
await at(line('find', 0) + 2.6); await answer(0);                       // the dot starts sliding, 55 px a second from 120
const slideAt = performance.now();
await p.waitForTimeout(Math.max(0, 5450 - (performance.now() - slideAt))); await p.keyboard.press('Space');
await shot('01-finding');
await p.waitForTimeout(Math.max(0, 9150 - (performance.now() - slideAt))); await p.keyboard.press('Space');
await p.waitForTimeout(250); await answer(0); const dropAt = performance.now();
await p.waitForTimeout(Math.max(0, 2350 - (performance.now() - dropAt))); await p.keyboard.press('Space');
await p.waitForTimeout(Math.max(0, 8650 - (performance.now() - dropAt))); await p.keyboard.press('Space');
await p.waitForTimeout(700); await answer(0);

await at(S.stripes.start); await shot('02-stripes');
await at(line('stripes', 1)); await answer(0); await p.waitForTimeout(250); await shot('03-stripes-answer'); await hl('#c-net');
await at(line('stripes', 2)); await hl('#c-doubt');
await at(S.bar.start); await hl(''); await click('#next');
await at(line('bar', 1)); await answer(0); await p.waitForTimeout(250); await shot('04-bar-answer');
await at(line('bar', 2)); await click('#next'); await at(line('bar', 2) + 2); await answer(1);
await at(S.secret.start); await click('#next'); await at(S.secret.start + 1); await answer(0); await at(S.secret.start + 1.8); await click('#next'); await at(S.secret.start + 2.6); await answer(0); await at(S.secret.start + 3.4); await click('#next');
await at(line('secret', 1)); await answer(0); await p.waitForTimeout(250); await shot('05-hidden');
await at(line('secret', 2)); await click('#next'); await p.waitForTimeout(250); await shot('06-results');
await p.evaluate(() => document.querySelector('#end h3').scrollIntoView({ behavior: 'smooth' }));

await at(S.how.start); await card(rows(cards.how));
for (let i = 0; i < 3; i++) { await at(line('how', i)); await on(i); }
await at(S.impact.start); await card(rows(cards.impact));
for (let i = 0; i < 2; i++) { await at(line('impact', i)); await on(i); }
await at(S.end.start); await card(rows(cards.end));
for (let i = 0; i < 3; i++) { await at(line('end', i)); await on(i); }
await at(tl.duration + 0.6); await cdp.send('Page.stopScreencast');

const end = wall0 + tl.duration + 0.6, keep = frames.filter((f, i) => i === frames.length - 1 || frames[i + 1][0] > wall0);
let list = '';
keep.forEach(([t, file], i) => { const a = i ? Math.max(t, wall0) : wall0, z = i + 1 < keep.length ? keep[i + 1][0] : end; if (z > a) list += `file '${file}'\nduration ${(z - a).toFixed(4)}\n`; });
writeFileSync('work/frames.txt', list + `file '${keep.at(-1)[1]}'\n`);
console.log('frames', frames.length, 'kept', keep.length);
if (end - keep.at(-1)[0] > 4) { console.error('The picture froze', (end - keep.at(-1)[0]).toFixed(1), 's before the end. Record again.'); process.exit(1); }
await b.close();
