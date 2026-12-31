# Pet the Corgi

<img src="assets/biscuit.png" width="140" alt="Biscuit">

Spend a quiet afternoon with Biscuit, a fluffy fawn-and-white Pembroke Welsh corgi. Walk through the meadow, play fetch or ask Biscuit to roll over for a belly rub.

## Play

Open **Pet the Corgi.html** in a browser with WebGL 2 enabled. The game runs offline. Sound starts with your first interaction in the meadow.

Tap or stroke Biscuit to ruffle his fur. Try **Leg rubs** or **Paw rubs**, scratch his rump for a wiggle or tap his name tag to see it swing. Touch one eye and he’ll close just that eye. You can pet his furry muzzle and chin. He only growls if you touch his black nose or inside his mouth. Once he’s splooting or rolled over, drag back and forth over his fur to see his eyes slowly close. Tapping or holding still won’t make him sleepy.

When Biscuit looks at you, watch for his ears to perk up just before he tilts his head. Sometimes he’ll try the other side too.

Choose **Fetch** and point at the grass. The dots show the throw and bounces, and the ring marks where the ball will stop. Click to throw, or drag and release on a touchscreen. Choose **Cancel** or press **Esc** to put the ball away.

While aiming, use **WASD** to walk, or drag with the mouse or two fingers. Drag sideways to turn and up or down to walk. Biscuit quickly steps into a side-on stance and keeps his head level as he watches the ball in your hand. He steps forward or backs up as you move, and runs to catch up if you get too far away. If you hurry past him, he may lose sight of the ball for a moment. He rocks back, plants a front paw and swings around, slowing as he faces you again. Once you throw, the view stays still unless you move it.

When you throw, Biscuit turns his head first, shifts his weight onto his hind legs and swings his shoulders around. He walks to short throws, trots a little farther and takes a slower step to line up before sprinting after long ones. He slows down and bends his front legs to scoop up the ball. Sometimes he curves in a little too late or overcorrects and misses on the other side. He braces on his front paws, skids sideways and takes a few steps back toward the ball as he regains his footing. Once he has the ball, he plants one front paw and steps around it to head back to you. After dropping it, he looks up at you for another throw. Tap the ball to aim again, or choose **Stop** during a chase to bring him back.

Biscuit naps for a minute or two when the meadow is quiet or after five quick retrieves. He’ll sleep through throws, and won’t chase those balls when he wakes. Pat him or ask for a trick to wake him sooner.

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Walk | Tap the ground | WASD or up and down |
| Look around | Drag the scenery | Left and right |
| Pet | Tap, hold or stroke Biscuit | P |
| Ask Biscuit to sit or stand | Sit down or Stand up | Space |
| Invite a belly rub | Roll over | R |
| Stretch both back legs out or get up | Sploot or Get up | X |
| Start aiming or stop a round | Fetch or Stop | F |
| Aim and throw | Point and click, or drag and release | Arrows, then Enter |
| Cancel a throw | Cancel | Esc |
| Toggle sound | Speaker | M |

## Build

With Node.js 24 or newer, run `npm ci` and `npm run check`. This checks types, runs the tests and builds `dist/Pet the Corgi.html`. The root HTML is a template. Only the built file includes the game, art, fonts and sound. To update Biscuit’s portrait after a modeling change, run `npm run portraits` before building.

The original 3D model, coat markings, fur, plants and motion are procedural. The [countryside panorama](assets/meadow.md) uses built-in imagegen. Sound generated the meadow recording, which was amplified and faded at the loop boundary. The short skid sound layers synthesized paw beats and rustling grass. The single-file build includes Three.js, Fraunces and Nunito with their licenses.
