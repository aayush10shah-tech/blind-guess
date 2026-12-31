# Devpost: 12 Days of AI

Track: AI for People (Health, Science & Accessibility). First drafted for the NeuroAI Hackathon, which closed before it was submitted.

**Title:** Blind Guess
**Tagline:** Find the blind spot in your own eye, then see what a neural network paints in the same hole.
**Built with:** javascript, python, pytorch, html5, css3, canvas, github-pages
**Links:** https://aayush10shah-tech.github.io/blind-guess/ and https://github.com/aayush10shah-tech/blind-guess
**Video:** https://youtu.be/8JZr4GiWt6Q

**Track: AI for People (Health, Science & Accessibility)**

## The problem
Gaps in your vision can hide. About half of people with glaucoma don't know they have it (National Eye Institute). It is hard to believe your own brain could cover up a gap like that, until you feel it happen.

## Inspiration
Each eye has a patch with no light sensors, where the optic nerve leaves. You never notice it, because your brain fills it in. Neural networks that repair photos do a similar job: guess what belongs in a hole from what surrounds it. Blind Guess gives both the same hole and compares the answers.

## What it does
1. **Finds your blind spot.** Cover one eye, look at a cross, and press a key when a sliding dot vanishes and when it comes back.
2. **Puts six pictures across it.** Stripes, a bar on both sides, a bar on one side, an edge, a checkerboard, and stripes with a hidden shape. You say what you see there.
3. **Shows the network's answer.** What it painted in the hole, and where it was unsure.

It takes about three minutes on a laptop. Nothing is sent anywhere.

## The neuroscience
- In monkeys, some cells in the first visual area respond more when a bar reaches past both sides of the blind spot. That is when people see one whole bar (Matsumoto & Komatsu, 2005).
- People even prefer the filled-in patch to a real one (Ehinger et al., 2017).
- One theory is that the brain constantly predicts its input (Rao & Ballard, 1999). The network here learned only that: predict the hidden part of a photo.

## The AI, and how I built it
The network has 211,834 weights and was trained in PyTorch on 193 public-domain photos. It never saw a test picture. It outputs a guess for each hidden pixel and how wrong it expects to be. It runs in the browser in plain JavaScript, and a test checks that against PyTorch.

On 540 patches from 45 photos by photographers it had never seen:
- its squared error was **14% lower** than letting the nearby greys spread inward (95% interval 8% to 20%), and 44% lower than one flat grey;
- its doubt tracked its real error, with a rank correlation of **0.88**.

## What I found
It carries on the stripes and joins a bar that comes out on both sides. When the bar enters from one side only, it lets it fade out. In the 2005 study, people didn't extend that bar either. It fails on the checkerboard, paints it nearly grey, and is most unsure there.

## Why it matters
In a study of 50 patients with vision loss from glaucoma, none picked the picture with black patches as what they saw, and 13 had not noticed any loss (Crabb et al., 2013). Teachers could use Blind Guess in class. And feeling your brain hide a gap is a good reason to get a dilated eye exam.

## Challenges
- Smooth areas are easy, so simply spreading the greys is hard to beat. Patch by patch the network wins only 51% of the time. Its gain comes from the harder patches.
- The first version highlighted one answer button, which could push people towards it. Now all the answers look the same.
- Similar shots by one photographer could have made the test too easy, so I split the photos by photographer.

## Limits
It is a comparison, not a model of the brain. What you saw is your own report, and six pictures are too few to measure anything about a person. It is not an eye test and can't find glaucoma.

## What's next
Try it with a group of people, add colour and motion, and test whether people's doubt lines up with the network's.

## When it was built
The app and the network were built on December 23, 2026, before this event opened. The demo video, a wording fix on the page and this write-up were finished on December 31.

## Credits and AI use
This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code, train and test the network, and draft the write-up and demo video. The video's voice is synthetic (Kokoro), and a script presses the keys in it. Photos: Wikimedia Commons and Openverse, all public domain or CC0, each listed in the repository. Fonts: Optician Sans and Atkinson Hyperlegible Next (SIL OFL). The papers were read as abstracts.

- Matsumoto & Komatsu 2005: https://doi.org/10.1152/jn.00811.2004
- Ehinger et al. 2017: https://doi.org/10.7554/eLife.21761
- Rao & Ballard 1999: https://doi.org/10.1038/4580
- Crabb et al. 2013: https://doi.org/10.1016/j.ophtha.2012.11.043
- National Eye Institute: https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/glaucoma
