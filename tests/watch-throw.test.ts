import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

function setup(fps: number) {
  const dog = new Biscuit(), player = new Walk(), rig = model()
  const game = dog.fetch, head = rig.face.node
  function tick() {
    player.update(1 / fps, game.aiming ? dog : undefined)
    dog.update(1 / fps, player)
    pose(rig, dog)
  }
  for (let i = 0; i < 5 * fps; i++) tick()
  dog.aimFetch(player)
  for (let i = 0; i < 2 * fps; i++) tick()
  function error() {
    const toHand = game.path.start.clone().sub(head.getWorldPosition(new Vector3()))
    return head.getWorldDirection(new Vector3()).angleTo(toHand)
  }
  return { dog, player, game, rig, tick, error }
}

test('short forward and backward steps keep the same side facing the player and eyes on the ball', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, player, game, rig, tick, error } = setup(fps)
    const facing = dog.yaw
    for (const sign of [1, -1]) {
      const start = dog.x, step = dog.step
      const lifted = new Set<number>()
      for (let i = 0; i < 1.8 * fps; i++) {
        player.move(0, Math.sign(Math.sin(facing)) * sign, 0.33 / fps, dog)
        tick()
        assert.ok(!game.stepTurn && !game.outbound && error() < 0.09)
        assert.ok(Math.abs(wrap(dog.yaw - facing)) < 0.13)
        for (const [j, { foot }] of rig.legs.entries()) {
          if (foot.getWorldPosition(new Vector3()).y > 0.03) lifted.add(j)
        }
      }
      assert.ok((dog.x - start) * Math.sin(facing) * sign > 0.34)
      assert.ok(dog.speed * sign > 0.28 && dog.step - step > 1 && lifted.size === 4)
    }
  }
})

test('turning the view slowly keeps Biscuit beside the hand without swinging his shoulders away', () => {
  const { dog, player, tick, error } = setup(60)
  const facing = dog.yaw
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 180; i++) {
      player.look(direction * 0.2 / 60, 0)
      tick()
      assert.ok(Math.abs(wrap(dog.yaw + player.yaw - facing)) < 0.1)
      assert.ok(error() < 0.06)
    }
    assert.ok(dog.speed * direction > 0.15)
  }
})

test('a long sideways walk leads to one turn and forward strides instead of endless backing', () => {
  const { dog, player, game, tick, error } = setup(60)
  let turns = 0
  for (let i = 0; i < 9 * 60; i++) {
    const turning = game.stepTurn
    player.move(0, 1, 0.32 / 60, dog)
    tick()
    if (!turning && game.stepTurn) turns++
    if (i === 60) assert.ok(dog.speed < -0.25)
    if (i >= 8 * 60) assert.ok(dog.speed > 0.25 && error() < 0.06)
  }
  assert.equal(turns, 1)
})

test('a fast pass outruns the neck, then a planted walking turn lets him lead with his nose again', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, player, game, rig, tick, error } = setup(fps)
    for (const key of ['KeyD', 'KeyA']) {
      player.keys.add(key)
      const before = dog.yaw
      let backing = false, forward = false, lag = false, time = 0, locked = 0
      let anchor: Vector3 | undefined, start: { x: number; z: number } | undefined
      for (let i = 0; i < 4 * fps; i++) {
        if (i === fps) player.stop()
        const { x, z, yaw, look } = dog
        tick()
        assert.ok(distance({ x, z }, dog) * fps < 0.8 && distance(player, dog) >= 0.73)
        assert.ok(Math.abs(wrap(yaw - dog.yaw)) * fps < 2.5)
        assert.ok(Math.abs(dog.look) <= 1.3 && Math.abs(dog.look - look) * fps < 4.7)
        if (dog.speed < -0.3 && !start) backing = true
        if (error() > 0.4) lag = true
        if (!game.stepTurn) continue
        time += 1 / fps
        start ??= { x, z }
        if (dog.speed > 0.4 && Math.abs(wrap(dog.yaw - before)) > 2) forward = true
        for (const { foot, front, s } of rig.legs) {
          const point = foot.getWorldPosition(new Vector3())
          const across = rig.root.worldToLocal(point.clone()).x * s
          assert.ok(across > 0.02 && across < 0.16)
          if (front && s === Math.sign(dog.turnSpeed) && time >= 0.11 && time < 0.3) {
            anchor ??= point
            assert.ok(anchor.distanceTo(point) < 0.001 && point.y < 0.019)
            locked++
          }
        }
      }
      assert.ok(lag && backing && forward && start && locked >= 3 && time > 1)
      assert.ok(distance(start, dog) > 0.2 && Math.abs(wrap(dog.yaw - before)) > 2.6)
      assert.ok(!game.stepTurn && game.aiming && dog.pawSpeed < 0.01 && error() < 0.05)
    }
  }
})

test('release or a new trick can interrupt the turn without waiting for the last step', () => {
  for (const action of ['throw', 'sit']) {
    const { dog, player, game, tick } = setup(60)
    player.keys.add('KeyD')
    for (let i = 0; i < 60; i++) tick()
    assert.ok(game.stepTurn)
    player.stop()
    if (action === 'throw') dog.throwBall()
    else dog.call('sit')
    assert.ok(!game.stepTurn && !game.aiming)
    if (action === 'throw') assert.ok(game.outbound && game.ball.equals(game.path.start))
    for (let i = 0; i < 900 && !dog.settled; i++) tick()
    assert.ok(dog.settled && (action === 'throw' ? game.phase === 'ready' : dog.sit === 1))
  }
})
