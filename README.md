# Street Rush Tycoon

A 60-second, 3-lane island courier game built with Vite, TypeScript, and HTML5 Canvas 2D. Original procedural art and Web Audio SFX — no copyrighted assets.

Play in the browser: [https://rah532.github.io/Street-Rush-Tycoon-/](https://rah532.github.io/Street-Rush-Tycoon-/)

## Play

- Desktop: Arrow keys or A / D, or click the left / right side of the road
- Mobile: swipe or tap the left / right side
- Mute toggle is in the top-right corner

Dodge traffic, grab glowing parcels and gold coins, chain combo multipliers, then spend cash in the garage on engine, bag, shield, and new island zones.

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
