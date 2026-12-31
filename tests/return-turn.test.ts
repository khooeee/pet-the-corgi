import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function pickup(fps: number, x: number, y: number) {
  const player = new Walk(), dog = new Biscuit(), view = viewpoint(), rig = model()
  const { fetch: game } = dog
  view.resize(fps === 20 ? 320 : 1280, 740)
  function advance() {
    dog.update(1 / fps, player)
    view.update(player, dog)
    pose(rig, dog, view.camera.position)
  }
  for (let i = 0; i < 5 * fps; i++) advance()
  dog.aimFetch(player)
  for (let i = 0; i < fps; i++) advance()
  game.path.aim(view.camera, new Vector2(x, y), player)
  dog.throwBall()
  for (let i = 0; i < 8 * fps && !game.turnHome; i++) advance()
  assert.ok(game.turnHome && game.phase === 'return' && game.grip === 1)
  return { dog, player, game, rig, advance, camera: view.camera }
}

test('the inside forepaw bears the first step, then the shoulders lead the hips around the turn', (t) => {
  t.mock.method(Math, 'random', () => 0.6)
  for (const [fps, x] of [[20, -0.64], [60, 0.78], [120, -0.78]]) {
    const { dog, rig, player, camera, game, advance } = pickup(fps, x, 1)
    const side = Math.sign(x)
    const start = { x: dog.x, z: dog.z }
    const foot = rig.legs.findIndex((leg) => leg.front && leg.s === side)
    const shoulder = () => rig.body.localToWorld(new Vector3(0, 0, 0.2))
    const hip = () => rig.body.localToWorld(new Vector3(0, 0, -0.33))
    let previous = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
    let anchor: Vector3 | undefined
    let outside = false, lead = false, locked = 0, frontTravel = 0, rearTravel = 0
    let chest = shoulder(), rump = hip(), peak = 0, sweep = 0
    const lifted = new Set<number>()
    for (let i = 1; i <= 2 * fps && game.turnHome; i++) {
      const yaw = dog.yaw, speed = dog.speed
      advance()
      const turn = side * wrap(dog.yaw - yaw)
      sweep += turn
      assert.ok(turn > -0.001 && turn * fps < 2.6 && Math.abs(dog.speed - speed) * fps < 4)
      const gaze = rig.face.node.getWorldDirection(new Vector3())
      if (sweep < 0.5 && side * wrap(Math.atan2(gaze.x, gaze.z) - dog.yaw) > 0.2) lead = true
      const paws = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
      const time = (i + 1) / fps
      if (time >= 0.1 && time <= 0.3) {
        anchor ??= paws[foot]
        assert.ok(paws[foot].distanceTo(anchor) < 0.001 && paws[foot].y < 0.019)
        if (paws[(foot + 2) % 4].y > 0.04) outside = true
        assert.ok(rig.body.position.x * side > 0.012)
      }
      for (const [j, p] of paws.entries()) {
        const local = rig.root.worldToLocal(p.clone())
        const across = local.x * rig.legs[j].s
        assert.ok(across > 0.025 && across < 0.16 && p.y >= 0.017)
        if (p.y > 0.04) lifted.add(j)
        if (time > 0.12 && time < 1.25 && previous[j].y < 0.01801 && p.y < 0.01801) {
          assert.ok(p.distanceTo(previous[j]) < 0.001)
          locked++
        }
      }
      previous = paws
      if (sweep > 0.95 && sweep < 2.65) {
        frontTravel += shoulder().distanceTo(chest)
        rearTravel += hip().distanceTo(rump)
      }
      chest = shoulder()
      rump = hip()
      peak = Math.max(peak, distance(start, dog))
      const mouth = rig.face.node.localToWorld(new Vector3(0, -0.107, 0.213))
      assert.ok(game.ball.distanceTo(mouth) < 0.001 && game.ball.y > game.radius)
      assert.ok(Math.abs(game.ball.clone().project(camera).x) < 1)
    }
    assert.ok(anchor && outside && lead && locked > fps && lifted.size === 4)
    assert.ok(frontTravel > rearTravel * 1.05 && rearTravel > 0.5 && peak > 0.4)
    const home = dog.beside(player)
    assert.ok(sweep > 3 && sweep < 3.5 && !game.turnHome && dog.speed > 1)
    assert.ok(Math.abs(wrap(dog.yaw - Math.atan2(home.x - dog.x, home.z - dog.z))) < 0.03)
  }
})

test('a nearby throw stays tight and a recovery that already faces home needs only a partial turn', (t) => {
  // The quicker launch gives him a straighter approach. Aim just beyond
  // the shoulder as well as beside it to exercise a full U-turn.
  for (const [x, minSweep] of [[0.25, 2.9], [0.32, 3], [0, 0]]) {
    const miss = x === 0
    const rng = t.mock.method(Math, 'random', () => miss ? 0.1 : 0.7)
    const { dog, game, player, advance } = pickup(60, x, miss ? 1 : -1)
    const start = { x: dog.x, z: dog.z }
    let sweep = 0, offset = 0
    for (let i = 0; i < 150 && game.turnHome; i++) {
      const yaw = dog.yaw
      advance()
      sweep += Math.abs(wrap(dog.yaw - yaw))
      offset = Math.max(offset, Math.abs(dog.x - start.x))
    }
    assert.ok(!game.turnHome)
    if (miss) assert.ok(sweep < 1.5)
    else {
      const home = dog.beside(player)
      assert.ok(offset < 0.28 && sweep > minSweep)
      assert.ok(Math.abs(wrap(dog.yaw - Math.atan2(home.x - dog.x, home.z - dog.z))) < 0.03)
    }
    for (let i = 0; i < 750 && game.active; i++) advance()
    assert.ok(game.phase === 'ready' && distance(dog, player) < 1.4)
    rng.mock.restore()
  }
})

test('walking into the turn never pushes Biscuit back onto a blocked path', () => {
  const { player, dog, game, advance } = pickup(60, 0, -1)
  player.keys.add('KeyW')
  for (let i = 0; i < 112; i++) {
    const before = { x: dog.x, z: dog.z }
    player.update(1 / 60)
    advance()
    assert.ok(distance(player, dog) >= 0.729 && distance(dog, before) < 2 / 60)
  }
  assert.ok(!game.turnHome && game.grip)
  player.stop()
  for (let i = 0; i < 600 && game.active; i++) advance()
  assert.equal(game.phase, 'ready')
})

test('a cue releases the turn and a moving player still receives the ball', () => {
  for (const stop of [false, true]) {
    const { player, dog, game, advance } = pickup(60, 0.2, 0.2)
    for (let i = 0; i < 21; i++) advance()
    if (stop) {
      dog.call('sit')
      assert.ok(!game.turnHome && !game.grip)
    } else {
      player.keys.add('KeyA')
      for (let i = 0; i < 55; i++) {
        player.update(1 / 60)
        advance()
      }
      player.stop()
    }
    for (let i = 0; i < 60 * 11; i++) advance()
    assert.ok(dog.settled && (stop ? dog.sit === 1 : game.phase === 'ready'))
    assert.ok(distance(player, dog) < 1.4)
  }
})
