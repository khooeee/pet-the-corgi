import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Object3D, Raycaster, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Ruffles } from '../src/dog/ruffles.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

test('a tap follows the clicked patch of fur through a head tilt, then fades', () => {
  const rig = model()
  const dog = new Biscuit()
  const player = new Walk()
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) dog.update(1 / 60, player)
    pose(rig, dog)
    rig.coat.ruffles.update(dog.time)
  }
  advance(180)
  rig.root.updateMatrixWorld()
  const head = rig.face.node
  const origin = head.localToWorld(new Vector3(0.08, 0.045, 0.3))
  const direction = new Vector3(0, 0, -1).transformDirection(head.matrixWorld)
  const hit = new Raycaster(origin, direction).intersectObject(rig.root, true)[0]
  const local = hit.object.worldToLocal(hit.point.clone())
  const { ruffles, fur } = rig.coat
  ruffles.touch(hit.object, hit.point, dog.time)
  dog.stroke('head', 0.22, -1)
  advance(1)
  const center = ruffles.centers.find((spot) => spot.w < 1)!
  assert.equal(fur.uniforms.centers.value, ruffles.centers)
  assert.ok(center.w > 0 && center.w < 0.05)
  advance(32)
  const move = hit.object.localToWorld(local)
  assert.ok(move.distanceTo(hit.point) > 0.005)
  assert.ok(move.distanceTo(new Vector3(center.x, center.y, center.z)) < 1e-6)
  advance(15)
  // At 0.8 seconds the ripple should be halfway through settling.
  assert.ok(Math.abs(center.w - 0.5) < 1e-6)
  advance(49)
  assert.ok(ruffles.centers.every((spot) => spot.w === 1))
})

test('overlapping taps settle independently and drags leave a bounded trail', () => {
  const fur = new Ruffles()
  const surface = new Object3D()
  const active = () => fur.centers.filter((spot) => spot.w < 1)
  fur.touch(surface, new Vector3(-0.2, 0, 0), 0)
  fur.touch(surface, new Vector3(0.2, 0, 0), 0.3)
  fur.update(0.4)
  assert.deepEqual(active().map((spot) => spot.x), [-0.2, 0.2])
  fur.update(1.7)
  assert.deepEqual(active().map((spot) => spot.x), [0.2])
  const direction = new Vector3(1, 0, 0)
  for (let i = 0; i < 120; i++) {
    const t = 2 + i / 60
    fur.touch(surface, new Vector3(i / 600, 0, 0), t, direction)
    fur.update(t)
  }
  assert.ok(active().length > 1 && active().length <= 4)
  assert.ok(fur.sweeps.some((sweep) => sweep.x > 0.5))
  fur.update(6)
  assert.equal(active().length, 0)
})
