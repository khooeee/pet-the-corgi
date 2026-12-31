import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

function visit(fps = 60) {
  const dog = new Biscuit()
  const player = new Walk()
  const rig = model()
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds * fps); i++) dog.update(1 / fps, player)
    pose(rig, dog)
  }
  advance(4)
  return { dog, rig, advance }
}

test('standing pats keep Biscuit alert while he leans into the hand', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, rig, advance } = visit(fps)
    const initial = rig.face.node.quaternion.clone()
    dog.stroke('head', 0.22)
    advance(0.1)
    assert.ok(rig.face.node.quaternion.angleTo(initial) < 0.04)
    advance(0.7)
    assert.ok(rig.face.node.quaternion.angleTo(initial) > 0.1)
    for (let i = 0; i < 12; i++) {
      dog.stroke(i % 2 ? 'head' : 'back', 0.22)
      advance(0.3)
      assert.ok(rig.face.eyes.every((eye) => eye.open.visible && eye.open.scale.y > 0.9))
    }
    dog.call('sit')
    advance(1)
    for (let i = 0; i < 24; i++) {
      dog.stroke('head', 0.22)
      advance(0.3)
      assert.equal(dog.pet.eyesClosed, 0)
      assert.ok(rig.face.eyes.every((eye) => eye.open.visible && eye.open.scale.y > 0.9))
    }
  }
})

test('after twelve pats while lying down, the eyes drift shut over four seconds, then reopen', () => {
  for (const command of ['sploot', 'roll'] as const) {
    const { dog, rig, advance } = visit()
    dog.call(command)
    advance(1.3)
    assert.ok(dog.settled)
    for (let i = 0; i < 11; i++) {
      dog.stroke('head', 0.22)
      advance(0.4)
      assert.equal(dog.pet.eyesClosed, 0)
      assert.ok(rig.face.eyes.every((eye) => eye.open.visible))
    }
    dog.stroke(command === 'roll' ? 'belly' : 'ear', 0.22)
    advance(0.1)
    assert.ok(dog.pet.eyesClosed < 0.02)
    advance(1.9)
    assert.ok(rig.face.eyes.every((eye) => eye.open.scale.y > 0.4 && eye.open.scale.y < 0.65))
    advance(2.1)
    assert.ok(rig.face.eyes.every((eye) => eye.closed.visible))
    advance(2.5)
    assert.equal(dog.pet.eyesClosed, 0)
  }
})

test('one long drag, pauses, transition pats and a previous trick cannot build up extra pats', () => {
  const { dog, advance } = visit()
  dog.call('sploot')
  for (let i = 0; i < 12; i++) dog.stroke('head', 0.22)
  advance(1)
  dog.stroke('ear', 0.22)
  dog.pet.held = true
  for (let i = 0; i < 30; i++) {
    dog.stroke('ear', 0.05, 1, 'drag')
    advance(0.1)
    assert.equal(dog.pet.eyesClosed, 0)
  }
  dog.pet.held = false
  for (let i = 0; i < 10; i++) dog.stroke('back', 0.22)
  advance(1.8)
  assert.equal(dog.pet.eyesClosed, 0)
  advance(1)
  dog.stroke('back', 0.22)
  advance(1.2)
  assert.equal(dog.pet.eyesClosed, 0)
  for (let i = 0; i < 10; i++) dog.stroke('ear', 0.22)
  dog.call('roll')
  advance(2)
  dog.stroke('head', 0.22)
  advance(1)
  assert.equal(dog.pet.eyesClosed, 0)
  for (let i = 0; i < 11; i++) dog.stroke('ear', 0.22)
  advance(4.2)
  assert.equal(dog.pet.eyesClosed, 1)
  dog.call()
  advance(1)
  assert.equal(dog.pet.eyesClosed, 0)
})

test('repeated strokes blend into a sustained scratch on either ear', () => {
  const { dog, rig, advance } = visit()
  for (let i = 0; i < 10; i++) {
    dog.stroke('ear', 0.04, 1)
    advance(0.1)
  }
  assert.ok(rig.face.node.rotation.z > 0.15)
  const previous = rig.face.node.quaternion.clone()
  dog.stroke('ear', 0.22, -1)
  advance(1 / 60)
  assert.ok(previous.angleTo(rig.face.node.quaternion) < 0.05)
  assert.ok(rig.face.eyes.every((eye) => eye.open.visible))
  advance(0.8)
  assert.ok(rig.face.node.rotation.z < -0.15)
})

test('a back scratch becomes a gentle lean with all paws planted', () => {
  const { dog, rig, advance } = visit()
  const facing = rig.root.rotation.y
  const feet = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
  for (const zone of ['back', 'rump'] as const) {
    dog.stroke(zone, 0.22)
    for (let i = 0; i < 60; i++) {
      const angle = rig.body.rotation.z
      advance(1 / 60)
      assert.ok(Math.abs(rig.body.rotation.z - angle) < 0.005)
      assert.ok(Math.abs(rig.root.rotation.y - facing) < 0.01)
      for (const [j, { foot }] of rig.legs.entries()) {
        assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(feet[j]) < 0.012)
      }
    }
    assert.ok(rig.body.position.x > 0.002)
  }
})

test('one rump scratch swings the hips side to side, then settles without sliding the paws', () => {
  for (const command of ['stand', 'sit', 'sploot', 'roll'] as const) {
    const { dog, rig, advance } = visit()
    dog.call(command)
    advance(1.5)
    const rear = () => rig.root.worldToLocal(rig.tail.getWorldPosition(new Vector3())).x
    const center = rear()
    const feet = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
    dog.stroke('rump', 0.22)
    let left = 0, right = 0
    for (let i = 0; i < 120; i++) {
      advance(1 / 60)
      const x = rear() - center
      left = Math.min(left, x)
      right = Math.max(right, x)
      if (command === 'stand') {
        for (const [j, { foot }] of rig.legs.entries()) {
          assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(feet[j]) < 0.012)
        }
      }
    }
    const reach = command === 'stand' ? 0.05 : 0.022
    assert.ok(left < -reach && right > reach)
    advance(1.5)
    assert.ok(Math.abs(rear() - center) < 0.002)
  }
})

test('holding a pat keeps Biscuit content until released or given another cue', () => {
  const { dog, advance } = visit()
  dog.stroke('head', 0.22)
  dog.pet.held = true
  advance(18)
  assert.equal(dog.pet.relaxed, 1)
  assert.equal(dog.rest, 0)
  dog.pet.held = false
  advance(2.5)
  assert.equal(dog.pet.relaxed, 0)
  dog.stroke('ear', 0.22)
  dog.pet.held = true
  advance(1)
  dog.call('sit')
  advance(0.9)
  assert.ok(!dog.pet.active && !dog.pet.held)
  assert.equal(dog.sit, 1)
})

test('eye and snout taps trigger a brief growl and a turn away, then the face relaxes', () => {
  for (const spot of ['eye', 'snout'] as const) {
    for (const side of [-1, 1]) {
      const { dog, rig, advance } = visit()
      dog.call('sploot')
      advance(1)
      for (let i = 0; i < 11; i++) dog.stroke('back', 0.22)
      dog.pet.held = true
      advance(0.6)
      const start = rig.face.node.position.clone()
      dog.pullAway(spot, side * 0.04)
      advance(0.13)
      assert.ok(!dog.pet.active && !dog.pet.held && dog.pet.turn * side < 0)
      const forward = new Vector3(0, 0, 1).applyQuaternion(rig.face.node.quaternion)
      assert.ok(start.sub(rig.face.node.position).dot(forward) > 0.02)
      assert.ok(spot === 'eye' ? dog.pet.squint > 0.5 : !dog.pet.squint)
      advance(0.35)
      assert.ok(!rig.face.tongue.visible && !dog.pet.eyesClosed)
      assert.ok(dog.pet.growl > 0.95 && rig.face.teeth.visible)
      assert.ok(rig.face.eyes.every(({ open }) => open.visible && open.scale.y < 0.7))
      dog.stroke('ear', 0.22)
      advance(1.2)
      assert.ok(!dog.pet.growl && !rig.face.teeth.visible)
      assert.ok(dog.pet.flinch < 0.01 && dog.pet.relaxed > 0.7 && !dog.pet.eyesClosed)
    }
  }
})
