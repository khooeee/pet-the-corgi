# Pet the Corgi

Use Node.js 24 or newer. Run `npm run check` to typecheck, test and build. Keep the game playable by opening the single offline HTML file.

## Code map

- `index.html` and `src/style.css` define the controls, game view and dialogs. `build.mjs` embeds the script, fonts, media and licenses in `dist/Pet the Corgi.html`.
- `.github/workflows/pages.yml` builds the single-file game and deploys it to GitHub Pages.
- `src/main.ts` runs the scene and animation clock. `src/play/` handles movement, camera framing, petting, sound and controls. `petting.ts` blends reactions to taps and strokes. `curiosity.ts` times ear perks and head tilts. `biscuit.ts` manages naps and transitions between standing, sitting, rolling over and splooting.
- `src/play/aim-gesture.ts` distinguishes repositioning from throwing. `throw-path.ts` carries the throw with the player and calculates the flight and bounces for the dotted arc in `throw-guide.ts` and the ball. `fetch.ts` controls the chase, pickup, return, rest after repeated deliveries and throws during naps. `overrun.ts` steers curved misses and `skid.ts` handles braking and turning back to the ball. `watch-throw.ts` keeps Biscuit watching the held ball as the player moves. `step-turn.ts` coordinates the forepaw plant and walking arc when changing sides or turning home after pickup. `src/world/ball.ts` draws the ball and its shadow. `src/dog/animate.ts` positions the ball in Biscuit’s mouth and pivots his rump around his shoulders for wiggles. `src/dog/gait.ts` plants his paws and animates walks, turns, trots and runs.
- `src/dog/` constructs and animates Biscuit. `roll.ts` coordinates the crouch and roll across the grass. `smile.ts` shapes the mouth for smiles and growls. `fluffy.ts` defines coat markings and hair directions, `groom.ts` builds curved strands and `pelt.ts` connects them to petting. `ruffles.ts` tracks touches on the moving dog and `coat.ts` animates nearby hairs. Run `npm run portraits` to regenerate the portrait from the model.
- `src/world/` builds the shadows, grass, wildflowers, butterflies and pollen. `horizon.ts` wraps the meadow panorama around the sky. `assets/` contains the panorama, ambience, growl, grass skid and Biscuit’s portrait.
- `tests/` checks behavior, geometry, framing and touch targets.
