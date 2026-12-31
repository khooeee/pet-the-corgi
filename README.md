# Pet the Corgi

<img src="assets/biscuit.png" width="140" alt="Biscuit">

Spend a quiet afternoon with Biscuit, a fluffy fawn-and-white Pembroke Welsh corgi. Walk through the meadow, play fetch or ask Biscuit to roll over for a belly rub.

## Play

Open **Pet the Corgi.html** in a browser with WebGL 2 enabled. The game runs offline. Sound starts with your first interaction in the meadow.

Tap or stroke Biscuit to ruffle his fur. He likes forehead pats and cheek scratches, and pulls away if you touch his eyes or snout. He stays alert while standing or sitting. Once he’s splooting or rolled over, give him twelve pats in a row to see his eyes slowly close.

Choose **Fetch** to throw the ball. Biscuit will chase it and bring it back. Tap the returned ball to throw again, or choose **Stop** during a round to call him back.

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Walk | Tap the ground | WASD or up and down |
| Look around | Drag the scenery | Left and right |
| Pet | Tap, hold or stroke Biscuit | P |
| Call Biscuit | Call Biscuit or tap Biscuit in the distance | C |
| Ask Biscuit to sit or stand | Sit down or Stand up | Space |
| Invite a belly rub | Roll over | R |
| Stretch both back legs out or get up | Sploot or Get up | X |
| Throw the ball or stop a round | Fetch or Stop | F |
| Toggle birdsong | Speaker | M |

## Build

With Node.js 24 or newer, run `npm ci` and `npm run check`. This checks types, runs the tests and builds `dist/Pet the Corgi.html`. The root HTML is a template. Only the built file includes the game, art, fonts and sound. To update Biscuit’s portrait after a modeling change, run `npm run portraits` before building.

The original 3D model, coat markings, fur, plants and motion are procedural. The [countryside panorama](assets/meadow.md) uses built-in imagegen. Sound generated the meadow recording, which was amplified and faded at the loop boundary. The single-file build includes Three.js, Fraunces and Nunito with their licenses.
