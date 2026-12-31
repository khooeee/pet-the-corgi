import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

function visit(fps: number) {
  const dog = new Biscuit(), player = new Walk(), rig = model()
  const game = dog.fetch
  const update = () => {
    player.update(1 / fps, game.aiming || dog.resting ? dog : undefined)
    dog.update(1 / fps, player)
  }
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds * fps); i++) update()
    pose(rig, dog)
  }
  function retrieve() {
    dog.aimFetch(player)
    advance(0.5)
    dog.throwBall()
    let delivered = false
    for (let i = 0; i < 15 * fps && game.active; i++) {
      assert.ok(!dog.resting)
      update()
      pose(rig, dog)
      if (game.phase === 'drop') delivered = true
    }
    assert.ok(delivered && game.phase === 'ready' && game.ball.y === game.radius)
  }
  advance(4)
  return { dog, player, game, rig, advance, retrieve }
}

test('five quick deliveries end with the ball clear of his paws and a long nap', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  for (const fps of [20, 60, 120]) {
    const { dog, player, game, rig, advance, retrieve } = visit(fps)
    for (let i = 0; i < 5; i++) {
      retrieve()
      assert.equal(dog.resting, i === 4)
    }
    const spot = { x: dog.x, z: dog.z, yaw: dog.yaw }
    advance(2)
    assert.ok(dog.sploot === 1 && rig.face.eyes.every(({ closed }) => closed.visible))
    for (const { foot } of rig.legs) assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(game.ball) > 0.1)
    assert.equal(game.expectant, 0)
    const dropped = game.ball.clone()
    dog.aimFetch(player)
    advance(1)
    game.cancelAim()
    assert.ok(game.ball.equals(dropped))
    for (let i = 0; i < 2; i++) {
      dog.aimFetch(player)
      advance(1)
      dog.throwBall()
      advance(0.25)
      assert.ok(game.ball.y > 0.5 && !game.outbound && game.anticipation < 0.001)
      advance(1.75)
      assert.ok(game.phase === 'ready' && game.ball.equals(game.landing))
      assert.ok(dog.resting && dog.sploot === 1 && !dog.speed && !game.grip)
      assert.equal(distance(dog, spot), 0)
      assert.equal(dog.yaw, spot.yaw)
    }
    advance(80)
    assert.ok(dog.resting && game.ball.equals(game.landing))
    advance(3)
    assert.ok(!dog.resting && dog.settled && game.ball.equals(game.landing))
    retrieve()
    assert.ok(!dog.resting)
  }
})

test('walking up to Biscuit or wandering off does not push him aside or wake him', () => {
  const { dog, player, advance } = visit(60)
  advance(10)
  const bed = { x: dog.x, z: dog.z, yaw: dog.yaw }
  player.keys.add('KeyW')
  advance(2)
  assert.ok(player.z < -0.4 && distance(player, dog) >= 0.73)
  player.stop()
  player.keys.add('KeyS')
  advance(3)
  assert.ok(distance(player, dog) > 3 && dog.resting && dog.sploot === 1)
  assert.equal(distance(bed, dog), 0)
  assert.equal(dog.yaw, bed.yaw)
  player.stop()
  dog.call('sit')
  advance(10)
  assert.ok(dog.settled && dog.sit === 1 && distance(player, dog) < 1.4)
})

test('cancelling throws and taking a break do not tire Biscuit out', () => {
  const { dog, player, game, retrieve, advance } = visit(60)
  for (let i = 0; i < 4; i++) {
    dog.aimFetch(player)
    game.cancelAim()
    retrieve()
    assert.ok(!dog.resting)
  }
  dog.aimFetch(player)
  advance(16)
  game.cancelAim()
  retrieve()
  assert.ok(!dog.resting)
})

test('idle naps vary from one to two minutes, and waking mid-throw never starts a chase', (t) => {
  for (const roll of [0, 0.99]) {
    const rng = t.mock.method(Math, 'random', () => roll)
    const { dog, player, game, advance } = visit(60)
    advance(10)
    assert.ok(dog.resting && dog.sploot === 1)
    advance(57.6 + 60 * roll)
    assert.ok(dog.resting)
    dog.aimFetch(player)
    dog.throwBall()
    advance(0.7)
    assert.ok(!dog.resting && game.active && !game.outbound)
    advance(2)
    assert.ok(dog.settled && game.phase === 'ready' && game.ball.equals(game.landing))
    rng.mock.restore()
  }
})
