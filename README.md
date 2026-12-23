# Street Rush Tycoon

A 200-level, 3-lane island courier game built with Vite, TypeScript, and Three.js. Original procedural low-poly 3D art, Web Audio SFX, and original zone beats — no copyrighted assets.

Play the live site until this branch is merged: [https://rah532.github.io/Street-Rush-Tycoon-/](https://rah532.github.io/Street-Rush-Tycoon-/)

## Play

- Desktop: Arrow keys or A / D, or tap the left / right side of the road
- Mobile: swipe once to shift exactly one lane, or tap left / right
- Mute toggle is in the top-right corner

Pick a free starter scooter or car, clear escalating level goals, buy the next ride to unlock the following level, grab power-up packages, pass lime BOOST riders for a speed burst, and chase near-miss streaks into Rush Fever.

## Develop

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

`base: './'` keeps asset paths working on the GitHub Pages subpath and inside a CrazyGames `.zip`. The production build writes `dist/` and copies the same static files to `docs/` (with `.nojekyll`) so Pages can serve either GitHub Actions or `main /docs`.

## CrazyGames

Zip the contents of `dist/` (not the folder itself) with `index.html` at the zip root. The game wraps CrazyGames SDK v3 in `src/sdk/portalSdk.ts`: gameplay start/stop, rewarded ads with pause + mute, and a local simulation fallback when the SDK is unavailable.

## Docs

- [Privacy](PRIVACY.md)
- [Terms](TERMS.md)
