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
    for (let frame = 0; frame < 270; frame++) {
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
  advance(200)
  assert.ok(dog.roll > 0.99)
  assert.ok(distance(player, dog) < 1.4)
  dog.stroke('belly', 0.7)
  advance(3)
  assert.ok(dog.pet > 0 && dog.joy > 0.6 && dog.command === 'roll')
  dog.call()
  advance(90)
  assert.ok(dog.roll < 0.01 && dog.pet === 0)
})

test('resting dog wakes up and reacts to a scratch, then settles', () => {
  const { dog, advance } = visit()
  advance(850)
  assert.ok(dog.rest > 0.9)
  dog.stroke('ear', 0.5)
  assert.ok(dog.tilt > 0.2)
  advance(100)
  assert.ok(dog.rest < 0.01)
  for (let i = 0; i < 32; i++) dog.stroke('rump', 0.15)
  assert.equal(dog.joy, 1)
  advance(500)
  assert.equal(dog.joy, 0)
  assert.ok(dog.side < 0)
})

test('Biscuit sits in place without steering from side to side and stays until released', () => {
  const { dog, advance } = visit()
  advance(180)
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
  advance(180)
  assert.equal(dog.sit, 1)
  player.go(3, 4)
  advance(550)
  assert.equal(dog.sit, 0)
  assert.equal(dog.command, 'stand')
  assert.ok(!player.moving)
  assert.ok(distance(player, { x: 3, z: 4 }) < 0.08)
  assert.ok(distance(dog, player) < 2.1)
})

test('switching tricks passes through standing, even after an interrupted roll', () => {
  const { dog, advance } = visit()
  advance(180)
  for (const action of ['sit', 'roll', 'sit'] as const) {
    dog.call(action)
    for (let frame = 0; frame < 120; frame++) {
      advance(1)
      assert.equal(dog.sit * dog.roll, 0)
    }
    assert.equal(dog[action], 1)
  }
  dog.call('roll')
  advance(64)
  assert.ok(dog.roll > 0 && dog.roll < 1)
  dog.call('sit')
  advance(90)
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
