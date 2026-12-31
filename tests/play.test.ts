import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'
import { wrap } from '../src/math.ts'

function visit() {
  const player = new Walk(),
    dog = new Biscuit()
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) {
      player.update(1 / 60)
      dog.update(1 / 60, player)
    }
  }
  return { player, dog, advance }
}

test('Biscuit can come around the player, including from directly behind', () => {
  for (const yaw of [0, 1.5, -1.5, Math.PI]) {
    const { player, dog, advance } = visit()
    player.yaw = yaw
    dog.call()
    for (let frame = 0; frame < 490; frame++) {
      advance(1)
      assert.ok(distance(dog, player) >= 0.729)
    }
    assert.equal(dog.arriving, false)
    assert.ok(Math.abs(distance(dog, player) - 1.29) < 0.07)
    assert.ok(dog.x * Math.sin(yaw) - dog.z * Math.cos(yaw) > 1.18)
  }
})

test('a roll requested at a distance waits until the dog is in reach', () => {
  const { player, dog, advance } = visit()
  dog.call('roll')
  advance(40)
  assert.equal(dog.roll, 0)
  advance(250)
  assert.ok(dog.roll > 0.99)
  assert.ok(distance(player, dog) < 1.4)
  dog.stroke('belly', 0.7)
  advance(3)
  assert.ok(dog.pet.active && dog.pet.belly < 0.05 && dog.command === 'roll')
  advance(45)
  assert.ok(dog.pet.belly > 0.8)
  assert.equal(dog.roll, 1)
  dog.call()
  advance(90)
  assert.ok(dog.roll < 0.01 && !dog.pet.active)
})

test('resting dog wakes up and reacts to a scratch, then settles', () => {
  const { dog, advance } = visit()
  advance(850)
  assert.ok(dog.rest > 0.9)
  assert.equal(dog.sploot, 1)
  dog.stroke('ear', 0.5)
  assert.equal(dog.pet.tilt, 0)
  advance(48)
  assert.ok(dog.pet.tilt > 0.15)
  advance(52)
  assert.ok(dog.rest < 0.01)
  assert.equal(dog.sploot, 0)
  for (let i = 0; i < 32; i++) dog.stroke('rump', 0.15)
  advance(60)
  assert.ok(dog.pet.joy > 0.75 && dog.pet.joy <= 1)
  advance(500)
  assert.ok(dog.pet.joy < 0.001)
  assert.equal(dog.pet.relaxed, 0)
})

test('Biscuit comes close, sploots awake for scratches and gets up on cue', () => {
  const { dog, player, advance } = visit()
  dog.call('sploot')
  advance(40)
  assert.equal(dog.sploot, 0)
  advance(240)
  assert.ok(dog.settled && distance(dog, player) < 1.4)
  assert.equal(dog.sploot, 1)
  dog.stroke('back', 0.5)
  advance(15)
  assert.ok(dog.pet.active && dog.pet.joy > 0 && dog.sploot === 1)
  advance(1200)
  assert.equal(dog.sploot, 1)
  assert.equal(dog.rest, 0)
  dog.call()
  advance(60)
  assert.equal(dog.sploot, 0)
  assert.ok(dog.settled)
})

test('asking for a sploot during a nap wakes Biscuit in place until a walk', () => {
  const { dog, player, advance } = visit()
  advance(850)
  dog.call('sploot')
  for (let i = 0; i < 120; i++) {
    advance(1)
    assert.equal(dog.sploot, 1)
  }
  assert.ok(dog.rest < 0.01)
  player.go(2, 2)
  advance(60)
  assert.equal(dog.command, 'stand')
  assert.equal(dog.sploot, 0)
})

test('Biscuit sits in place without steering from side to side and stays until released', () => {
  const { dog, advance } = visit()
  advance(240)
  const start = { x: dog.x, z: dog.z }
  dog.call('sit')
  let turn = 0
  for (let i = 0; i < 90; i++) {
    const yaw = dog.yaw
    advance(1)
    turn += Math.abs(wrap(dog.yaw - yaw))
    assert.ok(distance(dog, start) < 0.001)
  }
  assert.ok(turn < 0.01)
  assert.equal(dog.sit, 1)
  dog.stroke('back', 0.5)
  advance(1200)
  assert.equal(dog.sit, 1)
  assert.equal(dog.rest, 0)
  dog.call()
  advance(60)
  assert.equal(dog.sit, 0)
})

test('Biscuit finishes approaching before sitting and stands to follow a walk', () => {
  const { dog, player, advance } = visit()
  dog.call('sit')
  advance(30)
  assert.equal(dog.sit, 0)
  advance(240)
  assert.equal(dog.sit, 1)
  player.go(3, 4)
  advance(550)
  assert.equal(dog.sit, 0)
  assert.equal(dog.command, 'stand')
  assert.ok(!player.moving)
  assert.ok(distance(player, { x: 3, z: 4 }) < 0.08)
  assert.ok(distance(dog, player) < 2.1)
})

test('a sploot can blend with sitting or rolling, but sitting never overlaps a roll', () => {
  const { dog, advance } = visit()
  advance(240)
  for (const action of ['sit', 'roll', 'sploot', 'sit', 'sploot', 'roll', 'sit'] as const) {
    dog.call(action)
    for (let frame = 0; frame < 150; frame++) {
      advance(1)
      assert.ok(!dog.sit || !dog.roll)
      assert.ok(dog.sit + dog.roll + dog.sploot <= 1)
    }
    assert.equal(dog[action], 1)
  }
  dog.call('roll')
  advance(80)
  assert.ok(dog.roll > 0 && dog.roll < 1)
  dog.call('sit')
  advance(105)
  assert.equal(dog.sit, 1)
  assert.equal(dog.roll, 0)
})

test('a long walk stays within the meadow and a call still works at the edge', () => {
  const { dog, player, advance } = visit()
  player.keys.add('KeyW')
  player.look(1.3, -2)
  advance(760)
  assert.ok(Math.hypot(player.x, player.z) <= 7.351)
  player.stop()
  dog.call()
  advance(720)
  assert.ok(distance(player, dog) < 1.4)
  player.go(60, 30)
  advance(720)
  assert.ok(!player.moving)
})

test('Biscuit takes about three seconds to walk up and keeps step with the distance traveled', () => {
  for (const fps of [20, 60, 120]) {
    const player = new Walk(),
      dog = new Biscuit()
    dog.x = 0.15 // straight approach, no turning steps
    let meters = 0,
      peak = 0,
      elapsed = 0
    while (dog.arriving && elapsed < 4) {
      const previous = { x: dog.x, z: dog.z }
      dog.update(1 / fps, player)
      meters += distance(previous, dog)
      if (dog.arriving) assert.ok(Math.abs(dog.step - meters / dog.stride) < 1e-6)
      peak = Math.max(peak, dog.speed)
      elapsed += 1 / fps
    }
    assert.ok(!dog.arriving && elapsed > 2.7 && elapsed < 3.1)
    assert.ok(peak > 0.6 && peak <= 0.7)
    assert.ok(dog.speed < 0.5)
  }
})

test('idle smiles are brief and spaced apart, with a relaxed mouth during naps', () => {
  const { dog, advance } = visit()
  let smiling = 0,
    smiles = 0,
    lastSmile = -Infinity
  // Stay through even the longest nap to observe the next smile.
  for (let i = 0; i < 150 * 60; i++) {
    const before = dog.smile
    advance(1)
    if (!before && dog.smile) {
      assert.ok(dog.time - lastSmile >= 10)
      lastSmile = dog.time
      smiles++
    }
    if (dog.smile) smiling++
    if (dog.rest > 0.8 || dog.arriving) assert.equal(dog.smile, 0)
  }
  assert.ok(smiles >= 2)
  assert.ok(smiling < 60 * 18)
})
