# Pet the Corgi

<img src="assets/corgi-0.png" width="100" alt="Biscuit"> <img src="assets/corgi-1.png" width="100" alt="Pepper"> <img src="assets/corgi-2.png" width="100" alt="Honey"> <img src="assets/corgi-3.png" width="100" alt="Maple">

Meet Biscuit, a fluffy fawn-and-white Pembroke Welsh corgi. Explore an English meadow together with Pepper, Honey and Maple. Sit down and a second corgi will join you. Try scratching behind an ear or rubbing a belly.

## Play

Open **Pet the Corgi.html** in a browser with WebGL 2 enabled. The game runs offline. Sound starts with your first interaction in the meadow.

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Walk | Tap the ground | WASD or up and down |
| Look around | Drag the scenery | Left and right |
| Pet | Stroke a nearby dog | P |
| Choose a dog | Tap its name in the bottom bar or a distant dog | Tab and Enter |
| Call your dog | Call | C |
| Sit down or stand up | Sit down or Stand up | Space |
| Invite a belly rub | Roll over | R |
| Toggle birdsong | Speaker | M |

## Build

With Node.js 24 or newer, run `npm ci` and `npm run check`. This checks types, runs the tests and builds `dist/Pet the Corgi.html`. The root HTML is a template. Only the built file includes the game, art, fonts and sound. To update the four dog portraits after a modeling change, run `npm run portraits` before building.

The original 3D models, coat markings, fur, plants and motion are procedural. The [countryside panorama](assets/meadow.md) uses built-in imagegen. Sound generated the meadow recording, which was amplified and faded at the loop boundary. The single-file build includes Three.js, Fraunces and Nunito with their licenses.
