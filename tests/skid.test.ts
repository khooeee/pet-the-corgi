import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function overrun(t: TestContext, side: number, fps: number, angle = 90, cross = false, headStart = false) {
  const dog = new Biscuit(), player = new Walk(), view = viewpoint()
  const advance = () => dog.update(1 / fps, player)
  view.resize(1280, 720)
  for (let i = 0; i < 6 * fps; i++) advance()
  dog.aimFetch(player)
  if (headStart) {
    player.x = dog.x
    player.z = dog.z + 4.1
  }
  for (let i = 0; i < fps; i++) advance()
  view.update(player, dog)
  dog.fetch.path.aim(view.camera, new Vector2(side, 0.9), player)
  for (let i = 0; i < fps; i++) advance()
  const { landing } = dog.fetch
  const runway = distance(dog, landing)
  const heading = Math.atan2(landing.x - dog.x, landing.z - dog.z)
  const rolls = [0.1, cross ? 0.1 : 0.8, (angle - 45) / 90]
  const rng = t.mock.method(Math, 'random', () => rolls.shift() ?? 0.5)
  dog.throwBall()
  let wide = 0, opposite = 0, offset = 0, steering = 0, fastest = 0
  for (let i = 0; i < 5 * fps && !dog.fetch.skid; i++) {
    const yaw = dog.yaw
    advance()
    const dx = dog.x - landing.x, dz = dog.z - landing.z
    offset = (dx * Math.cos(heading) - dz * Math.sin(heading)) * Math.sign(side)
    wide = Math.max(wide, offset)
    opposite = Math.min(opposite, offset)
    if (distance(dog, landing) < runway * 0.75) {
      const rate = Math.abs(wrap(dog.yaw - yaw)) * fps
      fastest = Math.max(fastest, rate)
      if (rate > 0.12) steering += 1 / fps
    }
  }
  rng.mock.restore()
  assert.ok(dog.fetch.skid && dog.speed > 1.5 && dog.speed < 2.1 && dog.fetch.bend > 0.5)
  return { dog, advance, wide, opposite, offset, steering, fastest }
}

test('a miss bends gradually towards the ball or crosses its line and misses on the other side', (t) => {
  for (const side of [-0.45, 0.45]) {
    for (const cross of [false, true]) {
      const run = overrun(t, side, 60, 90, cross)
      assert.ok(run.steering > 1 && run.fastest < 1)
      if (cross) assert.ok(run.wide > 0.25 && run.offset < -0.25)
      else assert.ok(run.offset > 0.25 && run.wide > run.offset + 0.1 && run.opposite > -0.1)
    }
  }
})

test('forepaws brake first, then the hips skid through a variable angle and slow before the recovery steps', (t) => {
  const rig = model()
  const midpoint = (front: boolean) => {
    const [a, b] = rig.legs.filter((leg) => leg.front === front)
    return a.foot.getWorldPosition(new Vector3()).lerp(b.foot.getWorldPosition(new Vector3()), 0.5)
  }
  for (const [side, fps, degrees] of [[-0.45, 20, 45], [0.45, 60, 90], [-0.45, 120, 134.99]]) {
    const { dog, advance, offset } = overrun(t, side, fps, degrees, degrees > 90)
    const direction = Math.sign(side * offset)
    const { landing } = dog.fetch
    const { yaw: incoming, x: startX, z: startZ } = dog
    const across = (p: Vector3) => (p.x - startX) * Math.cos(incoming) - (p.z - startZ) * Math.sin(incoming)
    let frames = 0, braced = false, sweep = 0, peak = 0, late = 0, sliding = 0
    let previous: Vector3 | undefined
    while (dog.fetch.skid && frames++ < 2 * fps) {
      const { brace, rear, bank } = dog.fetch.skid
      pose(rig, dog)
      const head = rig.face.node
      const toBall = dog.fetch.ball.clone().sub(head.getWorldPosition(new Vector3()))
      assert.ok(head.getWorldDirection(new Vector3()).angleTo(toBall) < 0.04)
      const front = midpoint(true), back = midpoint(false)
      const turn = Math.abs(wrap(dog.yaw - incoming)) * 180 / Math.PI
      if (brace > 0.98) {
        assert.ok(Math.abs(front.y - 0.018) < 0.001 && Math.abs(across(front)) < 0.005)
        if (rear < 0.1 && turn < 5) braced = true
        if (rear === 1) {
          assert.ok(Math.abs(back.y - 0.018) < 0.001 && bank * direction < 0)
          sweep = Math.max(sweep, turn)
          sliding = Math.max(sliding, across(back) * direction)
          const speed = previous ? distance(previous, back) * fps : 0
          if (turn < 0.7 * degrees) peak = Math.max(peak, speed)
          if (turn > 0.92 * degrees) late = Math.max(late, speed)
        }
      }
      previous = back
      advance()
      assert.ok(Math.abs(dog.turnSpeed) < 3.5)
    }
    assert.ok(braced && sliding > 0.35 && frames / fps < 1.8)
    assert.ok(Math.abs(sweep - degrees) < 5, `${sweep}° instead of ${degrees}°`)
    assert.ok(peak > 1.2 && late > 0 && late < peak * 0.65)
    assert.equal(dog.fetch.phase, 'recover')
    assert.ok(Math.abs(wrap(dog.yaw - Math.atan2(landing.x - dog.x, landing.z - dog.z))) < 0.05)
    for (let i = 0; i < 2 * fps && !dog.fetch.grip; i++) {
      const bend = dog.fetch.bend
      advance()
      assert.ok(dog.fetch.bend >= bend)
    }
    assert.ok(dog.fetch.grip > 0)
  }
})

test('even a wide overcorrection near the edge keeps the nose, paws and tail in view', (t) => {
  const rig = model()
  for (const [width, height, edge] of [[320, 740, -0.64], [1280, 720, 0.8]]) {
    const dog = new Biscuit(), player = new Walk(), view = viewpoint()
    view.resize(width, height)
    const advance = () => {
      dog.update(1 / 60, player)
      view.update(player, dog)
    }
    for (let i = 0; i < 300; i++) advance()
    dog.aimFetch(player)
    for (let i = 0; i < 90; i++) advance()
    dog.fetch.path.aim(view.camera, new Vector2(edge, 1), player)
    const rolls = [0.1, 0.1, 0.999]
    const rng = t.mock.method(Math, 'random', () => rolls.shift() ?? 0.5)
    dog.throwBall()
    for (let i = 0; i < 360 && dog.fetch.phase === 'chase'; i++) {
      advance()
      pose(rig, dog)
      const points = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
      points.push(rig.face.node.localToWorld(new Vector3(0, 0, 0.23)), rig.tail.localToWorld(new Vector3(0, 0, -0.1)))
      for (const point of points) assert.ok(Math.abs(point.project(view.camera).x) < 1)
    }
    rng.mock.restore()
    assert.equal(dog.fetch.phase, 'recover')
  }
})

test('walking back while aiming gives Biscuit a head start but he still lets the ball land before sliding', (t) => {
  const { dog } = overrun(t, 0, 20, 90, false, true)
  assert.ok(dog.fetch.ball.equals(dog.fetch.landing))
})

test('a new cue interrupts the skid and releases the braced pose', (t) => {
  const { dog, advance } = overrun(t, 0.6, 60)
  for (let i = 0; i < 12; i++) advance()
  assert.equal(dog.fetch.skid?.brace, 1)
  dog.call('sit')
  assert.equal(dog.fetch.skid, undefined)
  for (let i = 0; i < 16 * 60; i++) advance()
  assert.ok(dog.settled && dog.sit === 1)
})
