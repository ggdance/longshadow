# Longshadow

The sun moves. Your towers stay put.

[Play in the browser](https://ggdance.github.io/longshadow/) · [Download the single HTML file](https://github.com/ggdance/longshadow/releases/latest/download/Longshadow.html)

[![Longshadow at sunrise](preview.jpg)](https://ggdance.github.io/longshadow/)

Place towers so their shadows cool the embers before they reach the snow. Keep the sunflowers in sunlight all day.

Drag the sun to preview any of the ten steps. When you're ready, run the day.

## Under the hood

The board is 7 × 7. Small enough to check every placement.

The [solver](src/core.js) runs without a renderer. It checks the puzzles during testing and gives hints during play, favoring solutions that keep the towers you've already placed. From level 5 onward, each puzzle has exactly one solution.

## Run locally

With Node.js 24 or newer and npm installed, run

```sh
npm ci
npm run dev
```

Open [localhost:5211](http://127.0.0.1:5211/) in a browser with WebGL 2.

- `npm test` checks the rules and all 15 levels.
- `npm run package` builds `dist/Longshadow.html` with the game, fonts and license notices. Open it directly to play offline.

## Making levels

Levels 2 to 15 were found by search. `tools/gen.mjs` generates candidate puzzles for one difficulty tier (`a` to `h`) and writes them to `tools/out/`, which is not checked in. `tools/pick.mjs` then takes the best candidates from tiers `a` to `g` and rewrites `src/levels.js`.

```sh
for tier in a b c d e f g; do node tools/gen.mjs $tier 45 0; done   # tier, seconds, seed
node tools/pick.mjs
npm test
```

The search is time-boxed, so a new run gives a different set of levels.

## License

[MIT](LICENSE). [Third-party notices](licenses/) cover Three.js, Marcellus and Hanken Grotesk.
