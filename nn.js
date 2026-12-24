// Runs the trained filler network in plain JavaScript. No library, no server.
// Same layers as train/model.py; tests/nn.test.js checks the numbers against PyTorch.
export const SIZE = 64;

/** Unpack weights: 16-bit integers, one scale per tensor. */
export function unpack(meta, buffer) {
  const all = new Int16Array(buffer), w = {};
  for (const [name, { shape, offset, scale }] of Object.entries(meta.tensors)) {
    const n = shape.reduce((a, b) => a * b, 1), out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = all[offset + i] * scale;
    w[name] = { shape, data: out };
  }
  return w;
}

function conv(x, w, name, stride = 1, dil = 1) {
  const { shape: [co, ci], data: k } = w[name + ".weight"], bias = w[name + ".bias"].data;
  const s = x.s, so = s / stride, out = new Float32Array(co * so * so);
  for (let o = 0; o < co; o++) {
    const base = o * so * so;
    out.fill(bias[o], base, base + so * so);
    for (let i = 0; i < ci; i++) for (let ky = 0; ky < 3; ky++) for (let kx = 0; kx < 3; kx++) {
      const v = k[((o * ci + i) * 3 + ky) * 3 + kx], dy = (ky - 1) * dil, dx = (kx - 1) * dil;
      for (let y = 0; y < so; y++) {
        const yy = y * stride + dy;
        if (yy < 0 || yy >= s) continue;
        const from = Math.max(0, Math.ceil(-dx / stride)), to = Math.min(so - 1, Math.floor((s - 1 - dx) / stride));
        let src = (i * s + yy) * s + from * stride + dx, dst = base + y * so + from;
        for (let n = from; n <= to; n++, src += stride, dst++) out[dst] += v * x.d[src];
      }
    }
  }
  return { d: out, c: co, s: so };
}
const relu = (x) => { for (let i = 0; i < x.d.length; i++) if (x.d[i] < 0) x.d[i] = 0; return x; };
const add = (a, b) => { for (let i = 0; i < a.d.length; i++) a.d[i] += b.d[i]; return a; };
function upJoin(x, y) {                       // double the size of x, then stack y's channels after it
  const s = y.s, d = new Float32Array((x.c + y.c) * s * s);
  for (let c = 0, p = 0; c < x.c; c++) for (let r = 0; r < s; r++) for (let q = 0; q < s; q++, p++) d[p] = x.d[(c * x.s + (r >> 1)) * x.s + (q >> 1)];
  d.set(y.d, x.c * s * s);
  return { d, c: x.c + y.c, s };
}

/** Mean grey of the pixels within two steps of the hole. The network only learns what to add to this. */
function rimMean(img, hole) {
  let sum = 0, n = 0;
  for (let i = 0; i < hole.length; i++) {
    if (hole[i]) continue;
    const y = Math.floor(i / SIZE), x = i % SIZE;
    let near = false;
    for (let a = Math.max(0, y - 2); a <= Math.min(SIZE - 1, y + 2); a++) for (let b = Math.max(0, x - 2); b <= Math.min(SIZE - 1, x + 2); b++) near ||= hole[a * SIZE + b] > 0;
    if (near) { sum += img[i]; n++; }
  }
  return sum / n;
}

/** img: 64x64 greys from -1 (black) to 1 (white). hole: 1 inside, 0 outside.
 *  Returns the guess for every pixel and the network's own expected error (standard deviation). */
export function fill(w, img, hole) {
  const n = SIZE * SIZE, inp = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { inp[i] = hole[i] ? 0 : img[i]; inp[n + i] = hole[i]; }
  const x0 = relu(conv({ d: inp, c: 2, s: SIZE }, w, "c0"));
  const x1 = relu(conv(relu(conv(x0, w, "c1", 2)), w, "c2"));
  let x = relu(conv(x1, w, "c3", 2));
  for (const [m, dil] of [["m1", 2], ["m2", 4], ["m3", 2], ["m4", 1]]) x = add(relu(conv(x, w, m, 1, dil)), x);
  x = relu(conv(upJoin(x, x1), w, "u1"));
  x = relu(conv(upJoin(x, x0), w, "u2"));
  const flat = rimMean(img, hole), o = conv(x, w, "out").d, guess = new Float32Array(n), doubt = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    guess[i] = hole[i] ? Math.max(-1, Math.min(1, flat + o[i])) : img[i];
    doubt[i] = hole[i] ? Math.exp(Math.max(-7, Math.min(2, o[n + i])) / 2) : 0;
  }
  return { guess, doubt };
}
