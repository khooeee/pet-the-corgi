# Pet the Corgi

Use Node.js 24 or newer. Run `npm run check` to typecheck, test and build. Keep the game playable by opening the single offline HTML file.

## Code map

- `index.html` and `src/style.css` define the controls, game view and dialogs. `build.mjs` embeds the script, fonts, media and licenses in `dist/Pet the Corgi.html`.
- `src/main.ts` runs the scene and animation clock. `src/play/` handles dog behavior, movement, camera framing, petting, sound and controls.
- `src/dog/` constructs and animates the dogs. The dogs share a base coat. `fluffy.ts` adds Biscuit’s longer fur and white markings. `pelt.ts` fits the touch surface to the fur. Run `npm run portraits` to regenerate the picker icons from the models.
- `src/world/` builds the panorama, shadows, grass, wildflowers, butterflies and pollen. `assets/` contains the panorama, ambience and portraits.
- `tests/` checks behavior, geometry, framing and touch targets.
