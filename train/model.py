"""The network, the hole, and the simple rivals it is compared with."""
import torch, torch.nn as nn, torch.nn.functional as F

SIZE = 64

class Filler(nn.Module):
    """Sees a 64x64 grey patch with a hole. For each pixel gives a guess and how unsure it is (log variance)."""
    def __init__(s, a=12, b=32, c=64):
        super().__init__()
        k = lambda i, o, st=1, d=1: nn.Conv2d(i, o, 3, st, d, d, padding_mode="zeros")
        s.c0, s.c1, s.c2, s.c3 = k(2, a), k(a, b, 2), k(b, b), k(b, c, 2)
        s.m1, s.m2, s.m3, s.m4 = k(c, c, 1, 2), k(c, c, 1, 4), k(c, c, 1, 2), k(c, c)
        s.u1, s.u2, s.out = k(c + b, b), k(b + a, a), k(a, 2)
    def forward(s, img, hole):
        r = F.relu
        x0 = r(s.c0(torch.cat([img * (1 - hole), hole], 1)))
        x1 = r(s.c2(r(s.c1(x0))))
        x = r(s.c3(x1))
        for m in (s.m1, s.m2, s.m3, s.m4): x = r(m(x)) + x
        up = lambda t: F.interpolate(t, scale_factor=2, mode="nearest")
        x = r(s.u1(torch.cat([up(x), x1], 1)))
        x = r(s.u2(torch.cat([up(x), x0], 1)))
        o = s.out(x)
        return ring_mean(img, hole) + o[:, :1], o[:, 1:].clamp(-7, 2)   # it learns what to add to a flat grey

def ellipse(w, h, cx=0.0, cy=0.0):
    """Hole mask(s): 1 inside. w and h are full width and height in pixels; tensors of shape (n,1,1,1) or numbers."""
    g = torch.arange(SIZE) - (SIZE - 1) / 2
    y, x = torch.meshgrid(g, g, indexing="ij")
    return ((((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2) <= 1).float()

def ring_mean(img, hole):
    """Rival 1: one flat grey, the mean of the pixels touching the hole."""
    rim = F.max_pool2d(hole, 5, 1, 2) - hole
    return ((img * rim).sum((2, 3), True) / rim.sum((2, 3), True)).expand_as(img)

def diffuse(img, hole, steps=1500):
    """Rival 2: let the greys around the hole spread inward until they settle (heat equation)."""
    x = img * (1 - hole) + ring_mean(img, hole) * hole
    k = torch.tensor([[0, .25, 0], [.25, 0, .25], [0, .25, 0]])[None, None]
    for _ in range(steps): x = img * (1 - hole) + F.conv2d(F.pad(x, (1,) * 4, mode="replicate"), k) * hole
    return x
