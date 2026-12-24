"""Train the filler on photographs only. Usage: python train.py PHOTO_DIR MINUTES
About 45 photos, from photographers who appear nowhere in training, are kept out for evaluate.py."""
import hashlib, json, math, os, sys, time
import numpy as np, torch, torch.nn.functional as F
from PIL import Image
from model import Filler, ellipse, SIZE

torch.set_num_threads(6); torch.manual_seed(1); rng = np.random.default_rng(1)
here = os.path.dirname(os.path.abspath(__file__))

def load(path):
    im = Image.open(path).convert("L")
    return [np.asarray(im.resize((max(SIZE, int(im.width * s)), max(SIZE, int(im.height * s))), Image.LANCZOS), np.float32) / 127.5 - 1 for s in (1, .5, .28)]

def split(folder):
    """Training and held-out files. Whole photographers are held out, so near-identical shots never sit on both sides."""
    by = {}
    for name in ("photos.json", "photos-openverse.json"):
        for p in json.load(open(os.path.join(here, name), encoding="utf-8")):
            by.setdefault(p["author"], []).append(os.path.join(folder, p["file"]))
    train, held = [], []
    for a in sorted(by, key=lambda a: hashlib.md5(a.encode()).hexdigest()):
        (held if len(held) + len(by[a]) <= 45 and len(by[a]) <= 6 else train).extend(by[a])
    return train, held

def patch(pyr, rng):
    a = pyr[rng.integers(3)]
    y, x = rng.integers(a.shape[0] - SIZE + 1), rng.integers(a.shape[1] - SIZE + 1)
    return a[y:y + SIZE, x:x + SIZE]

def batch(pyrs, n, rng):
    out = []
    while len(out) < n:
        p = patch(pyrs[rng.integers(len(pyrs))], rng)
        if p.std() < .04 and rng.random() < .8: continue      # most blank sky teaches nothing
        p = np.rot90(p, rng.integers(4))
        if rng.random() < .5: p = p[:, ::-1]
        m = p.mean(); p = (p - m) * rng.uniform(.7, 1.6) + m * rng.uniform(.5, 1)
        out.append(np.clip(p * float(rng.choice([1, -1])), -1, 1).astype(np.float32))
    return torch.from_numpy(np.stack(out).copy())[:, None]

def holes(n, rng):
    f = lambda lo, hi: torch.tensor(rng.uniform(lo, hi, (n, 1, 1, 1)), dtype=torch.float32)
    return ellipse(f(14, 24), f(16, 28), f(-3, 3), f(-3, 3))

if __name__ == "__main__":
    train, _ = split(sys.argv[1]); pyrs = [load(f) for f in train]
    net = Filler(); opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-4)
    print("photos", len(pyrs), "weights", sum(p.numel() for p in net.parameters()), flush=True)
    limit, t0, step, avg = float(sys.argv[2]) * 60, time.time(), 0, None
    while (done := (time.time() - t0) / limit) < 1:
        for g in opt.param_groups: g["lr"] = 2.5e-3 * min(1, step / 100) * (.5 + .5 * math.cos(math.pi * done)) + 1e-5
        img, hole = batch(pyrs, 24, rng), holes(24, rng)
        mu, lv = net(img, hole)
        err = (mu - img) ** 2
        nll = .5 * (lv + err.detach() / lv.exp())               # doubt is learned from the error, without bending the guess
        loss = ((err + .02 * nll) * hole).sum() / hole.sum()
        opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1); opt.step()
        e = float((err.detach() * hole).sum() / hole.sum()); avg = e if avg is None else .99 * avg + .01 * e; step += 1
        if step % 200 == 0: print(step, f"{time.time() - t0:.0f}s mse {avg:.4f}", flush=True); torch.save(net.state_dict(), os.path.join(sys.argv[1], "..", "filler.pt"))
    torch.save(net.state_dict(), os.path.join(sys.argv[1], "..", "filler.pt")); print("done", step)
