"""Score the filler on photos it never saw, against two simple rivals, then export it for the browser.
Usage: python evaluate.py PHOTO_DIR   (expects filler.pt beside PHOTO_DIR)"""
import json, os, sys
import numpy as np, torch
from model import Filler, ellipse, ring_mean, diffuse, SIZE
from train import load, split, patch

torch.set_num_threads(6); rng = np.random.default_rng(7)
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
net = Filler(); net.load_state_dict(torch.load(os.path.join(sys.argv[1], "..", "filler.pt"))); net.eval()
_, held = split(sys.argv[1]); pyrs = [load(f) for f in held]

ps, who = [], []
for k, pyr in enumerate(pyrs):                      # the same number of patches from every held-out photo
    got = 0
    for _ in range(200):
        p = patch(pyr, rng)
        if p.std() >= .04: ps.append(p.copy()); who.append(k); got += 1
        if got == 12: break
img = torch.from_numpy(np.stack(ps))[:, None]; who = np.array(who)
hole = ellipse(18, 22)[None, None].expand_as(img)
with torch.no_grad(): mu, lv = net(img, hole)
mu = mu.clamp(-1, 1)
mse = lambda x: (((x - img) ** 2 * hole).sum((1, 2, 3)) / hole.sum((1, 2, 3))).numpy()
m = {"network": mse(mu), "diffusion": mse(diffuse(img, hole)), "flat": mse(ring_mean(img, hole))}
by_photo = {k: np.array([v[who == j].mean() for j in np.unique(who)]) for k, v in m.items()}
res = {"held_out_photos": int(len(np.unique(who))), "patches": len(ps), "mse": {k: round(float(v.mean()), 4) for k, v in by_photo.items()}}
for r in ("diffusion", "flat"):                     # bootstrap over photos, not patches: patches of one photo are alike
    a, b = by_photo["network"], by_photo[r]
    boots = [1 - a[i].mean() / b[i].mean() for i in (rng.integers(len(a), size=len(a)) for _ in range(4000))]
    res[f"less_error_than_{r}"] = [round(float(x), 3) for x in (1 - a.mean() / b.mean(), *np.percentile(boots, [2.5, 97.5]))]
    res[f"patches_better_than_{r}"] = round(float((m["network"] < m[r]).mean()), 3)
sd = ((lv.exp() * hole).sum((1, 2, 3)) / hole.sum((1, 2, 3))).sqrt().numpy(); real = np.sqrt(m["network"])
rank = lambda v: np.argsort(np.argsort(v)); res["doubt_vs_real_error_rank_corr"] = round(float(np.corrcoef(rank(sd), rank(real))[0, 1]), 3)
q = np.argsort(sd); res["real_error_by_doubt_quarter"] = [round(float(real[i].mean()), 3) for i in np.array_split(q, 4)]
print(json.dumps(res, indent=1)); json.dump(res, open(os.path.join(root, "train", "results.json"), "w"), indent=1)

tensors, chunks, off = {}, [], 0
for name, t in net.state_dict().items():
    a = t.numpy().ravel(); s = float(np.abs(a).max() / 32767)
    tensors[name] = {"shape": list(t.shape), "offset": off, "scale": s}; chunks.append(np.round(a / s).astype("<i2")); off += a.size
os.makedirs(os.path.join(root, "model"), exist_ok=True)
np.concatenate(chunks).tofile(os.path.join(root, "model", "filler.bin")); json.dump({"tensors": tensors}, open(os.path.join(root, "model", "filler.json"), "w"))
ref = [{"img": np.round(img[i, 0].numpy().ravel(), 4).tolist(), "guess": np.round(mu[i, 0].numpy().ravel(), 4).tolist(), "sd": np.round((lv[i, 0] / 2).exp().numpy().ravel(), 4).tolist()} for i in (0, len(ps) // 2)]
json.dump({"hole": hole[0, 0].numpy().astype(int).ravel().tolist(), "cases": ref}, open(os.path.join(root, "tests", "reference.json"), "w"))
print("weights", off)
