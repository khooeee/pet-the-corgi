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
  advance(2.5)
  return { dog, rig, advance }
}

test('one head pat eases the eyes shut and lingers before Biscuit looks up again', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, rig, advance } = visit(fps)
    const eye = rig.face.eyes[0]
    const initial = rig.face.node.quaternion.clone()
    dog.stroke('head', 0.22)
    advance(0.1)
    assert.ok(eye.open.scale.y > 0.9 && eye.open.scale.y < 1)
    assert.ok(rig.face.node.quaternion.angleTo(initial) < 0.04)
    advance(0.2)
    assert.ok(eye.open.scale.y > 0.45 && eye.open.scale.y < 0.75)
    advance(0.5)
    assert.ok(eye.closed.visible)
    assert.ok(rig.face.node.quaternion.angleTo(initial) > 0.1)
    advance(0.4)
    assert.ok(eye.closed.visible)
    advance(0.4)
    assert.ok(eye.open.visible && eye.open.scale.y < 0.75)
    advance(0.8)
    assert.ok(eye.open.scale.y > 0.9 && dog.pet.relaxed === 0)
  }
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
  assert.ok(rig.face.eyes.every((eye) => eye.closed.visible))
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
