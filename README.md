# Blind Guess

Find the blind spot in your own eye, then see what a small neural network paints in the same hole.

**Try it:** https://aayush10shah-tech.github.io/blind-guess/ (best on a laptop, about three minutes)  
**Watch the demo (2:32):** https://youtu.be/8JZr4GiWt6Q

Each eye has a patch with no light sensors, where the optic nerve leaves. You don't notice it because your brain fills it in. Blind Guess finds that patch with a sliding dot, puts six pictures across it, and asks what you see there. Then it shows what the network guessed for the same missing piece, and how unsure it was.

## The network

- A convolutional network with 211,834 weights. It sees a 64×64 grey picture with a hole and guesses the hidden pixels, plus how wrong it expects to be.
- It learned from 193 public-domain photographs only. It never saw a stripe, bar or checkerboard test.
- It runs in plain JavaScript in the browser ([`nn.js`](nn.js)). A test checks its numbers against PyTorch.

### How good is it?

Tested on 540 patches from 45 photographs. None of their photographers appear in the training set.

| Method | Mean squared error in the hole (black = -1, white = 1) |
|---|---|
| Network | 0.061 |
| Letting the surrounding greys spread inward | 0.071 |
| One flat grey | 0.109 |

The network's error is 14% lower than spreading the greys inward (95% interval 8% to 20%, resampling photos) and 44% lower than flat grey (39% to 50%). The gain over spreading comes from the harder patches: patch by patch, the network wins only 51% of the time, because on smooth areas simple spreading is already very good.

Its doubt is useful: across patches, the rank correlation between how wrong it expected to be and how wrong it was is 0.88.

On the test pictures it carries on the stripes, the edge between dark and light, and the bar that leaves the hole on both sides. It lets the one-sided bar fade out. It fails on the checkerboard, painting it nearly flat grey, and is most unsure there.

All numbers are in [`train/results.json`](train/results.json).

## Limits

- This is a comparison, not a model of the brain. The network has no eyes, no movement and no second look.
- What you saw is what you report, so it can't be checked by the page. The six pictures are too few to measure anything about a person.
- Finding the spot depends on a steady gaze and head.
- It is not an eye test and can't find glaucoma or any other disease.

## Run it

```sh
python -m http.server 8766      # then open http://localhost:8766
npm test                        # Node 22 or later, nothing to install
```

To train again you need PyTorch, NumPy and Pillow:

```sh
python train/fetch_photos.py photos        # Wikimedia Commons, slow on purpose
python train/fetch_openverse.py photos     # Openverse
python train/train.py photos 14
python train/evaluate.py photos            # scores it and writes model/
```

The searches can return different photos later. Every photo used is listed with its author and page in [`train/photos.json`](train/photos.json) and [`train/photos-openverse.json`](train/photos-openverse.json). The photos themselves are not in this repository.

## Science

- Matsumoto & Komatsu (2005), neurons in monkey V1 respond when a bar crosses the blind spot. [doi:10.1152/jn.00811.2004](https://doi.org/10.1152/jn.00811.2004)
- Ehinger et al. (2017), people trust filled-in patches more than real ones. [doi:10.7554/eLife.21761](https://doi.org/10.7554/eLife.21761)
- Rao & Ballard (1999), vision as prediction. [doi:10.1038/4580](https://doi.org/10.1038/4580)
- Crabb et al. (2013), how vision loss from glaucoma looks to patients. [doi:10.1016/j.ophtha.2012.11.043](https://doi.org/10.1016/j.ophtha.2012.11.043)
- [National Eye Institute on glaucoma](https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/glaucoma)

These points come from the abstracts of the four papers, not the full texts.

## Credits

This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code, train and test the network, and draft the write-up and demo video. The video's voice is synthetic (Kokoro).

Fonts: Optician Sans and Atkinson Hyperlegible Next, both under the SIL Open Font License (see `fonts/`). Code: MIT.
