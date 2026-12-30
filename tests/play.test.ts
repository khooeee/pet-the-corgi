import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pack, distance } from '../src/play/pack.ts'
import { Walk } from '../src/play/walk.ts'

function visit() {
  const player = new Walk(),
    pack = new Pack()
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) {
      player.update(1 / 60)
      pack.update(1 / 60, player)
    }
  }
  return { player, pack, advance }
}

test('every dog can come around the player, including from directly behind', () => {
  for (const yaw of [0, 1.5, -1.5, Math.PI])
    for (let i = 0; i < 4; i++) {
      const { player, pack, advance } = visit()
      player.yaw = yaw
      const dog = pack.dogs[i]
      pack.call(dog)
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
  const { player, pack, advance } = visit()
  const dog = pack.dogs[3]
  pack.call(dog)
  dog.rolling = true
  advance(40)
  assert.equal(dog.roll, 0)
  advance(200)
  assert.ok(dog.roll > 0.99)
  assert.ok(distance(player, dog) < 1.4)
  pack.stroke(dog, 'belly', 0.7)
  advance(3)
  assert.ok(dog.pet > 0 && dog.joy > 0.6 && dog.rolling)
  pack.call(pack.dogs[1])
  advance(90)
  assert.ok(dog.roll < 0.01 && dog.pet === 0)
})

test('resting dog wakes up and reacts to a scratch, then settles', () => {
  const { pack, advance } = visit()
  advance(850)
  const dog = pack.friend
  assert.ok(dog.rest > 0.9)
  pack.stroke(dog, 'ear', 0.5)
  assert.ok(dog.tilt > 0.2)
  advance(100)
  assert.ok(dog.rest < 0.01)
  for (let i = 0; i < 32; i++) pack.stroke(dog, 'rump', 0.15)
  assert.equal(dog.joy, 1)
  advance(500)
  assert.equal(dog.joy, 0)
  assert.ok(dog.side < 0)
})

test('sitting brings the dog closer, walking stands up and the dog follows', () => {
  const { pack, player, advance } = visit()
  advance(120)
  player.sit()
  pack.call()
  advance(150)
  assert.ok(distance(pack.friend, player) < 1.1)
  assert.ok(player.height < 0.36)
  player.go(3, 4)
  advance(550)
  assert.equal(player.seated, false)
  assert.ok(!player.moving)
  assert.ok(distance(player, { x: 3, z: 4 }) < 0.08)
  assert.ok(distance(pack.friend, player) < 2.1)
})

test('a long walk stays within the meadow and a call still works at the edge', () => {
  const { pack, player, advance } = visit()
  player.keys.add('KeyW')
  player.look(1.3, -2)
  advance(760)
  assert.ok(Math.hypot(player.x, player.z) <= 7.351)
  player.stop()
  pack.call(pack.dogs[3])
  advance(720)
  assert.ok(distance(player, pack.friend) < 1.4)
  player.go(60, 30)
  advance(720)
  assert.ok(!player.moving)
})

test('sitting quietly brings a second dog into petting range', () => {
  const { pack, player, advance } = visit()
  player.sit()
  pack.call()
  advance(540)
  const neighbor = pack.dogs[1]
  assert.ok(distance(neighbor, player) < 1.9)
  assert.ok(neighbor.resting)
  assert.ok(distance(pack.friend, neighbor) > 0.7)
})
