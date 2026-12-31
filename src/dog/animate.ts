import { Euler, Quaternion, Vector3 } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from '../play/biscuit.ts'
import type { Model } from './model.ts'
import { rollOver } from './roll.ts'
import { walkLeg } from './gait.ts'

const pitchAxis = new Vector3(1, 0, 0)
const vertical = new Vector3(0, 1, 0)
const direction = new Vector3()
const gaze = new Euler()
const waitingPose = new Quaternion(), chest = new Quaternion()

export function pose(rig: Model, dog: Biscuit, viewer?: Vector3) {
  const { root, sway, body, face, legs, tail } = rig
  const { sit, rest, pet, curiosity } = dog
  const { bend, grip, jaw: hold, anticipation, expectant, glance, skid, tracking, launch } = dog.fetch
  const brace = skid?.brace ?? 0, bank = skid?.bank ?? 0
  const turn = dog.fetch.stepTurn
  const { sprint, trot } = dog
  const { relaxed, joy, flinch } = pet
  const growl = pet.growl * (1 - hold)
  const smile = dog.smile * (1 - growl)
  const grounded = dog.roll > 0 && dog.sploot > 0
  const { fore, pitch, roll, angle, side, drop, travel, stretch, poseLeg } = rollOver(dog.roll, grounded)
  const sploot = grounded ? stretch : dog.sploot
  const step = dog.step * Math.PI * 2
  const t = dog.time
  const run = clamp(dog.pawSpeed / dog.walkSpeed)
  const upright = 1 - sit - dog.roll - dog.sploot
  const rock = dog.rockBack * (1 - bend) * upright
  const bounce = (1 - brace) * (1 - bend) * (1 - 0.6 * (turn?.weight ?? 0)) * (1 - rock)
  const hop = (0.38 * run + 0.55 * trot) * (1 - 0.6 * sprint) * Math.sin(step * 2 - 0.5) * bounce
  const bound = sprint * Math.sin(step - 1.23) * bounce
  const breath = Math.sin(t * 3.3 + joy * Math.sin(t * 4))
  const lean = -0.038 * upright * pet.back - 0.085 * (turn?.lean ?? 0)
  const wiggle = pet.rump * (1 - run) * (1 - flinch)
  const beat = t * 10.8 + 0.25 * Math.sin(t * 3.2)
  const swing = (0.076 + 0.05 * upright) * wiggle * Math.sin(beat)
  const sleepy = rest * (0.96 + 0.04 * breath) * (1 - flinch)
  root.position.set(dog.x, 0, dog.z)
  root.rotation.y = dog.yaw
  root.translateX(-travel)
  // Pivot around the shoulders so the rump swings while the chest stays put.
  const pivot = 0.2 + 0.13 * sploot
  sway.rotation.y = swing
  sway.position.set(-pivot * Math.sin(swing), 0, pivot * (1 - Math.cos(swing)))
  const haunch = 0.47 * sit
  // Lean into back scratches around the line of the paws.
  body.position.x = -0.258 * lean + 0.021 * bank
  // Let the paws slide out before lowering the chest to the grass.
  const lowerChest = grounded ? 0.003 * stretch : 0.103 * sploot ** 2
  // Fold the forelegs to bring the chest down between the paws. Rotate
  // about the hips so the hind legs can keep driving the last few steps.
  const dip = 0.207 * bend
  // Sit back a little over the hocks, keeping the shoulders up and the
  // paws in their normal footprints as the weight comes forward again.
  body.position.z = -0.041 * rock
  const crouch = 0.019 * brace + 0.012 * Math.abs(bank) + 0.016 * rock
  const tilt = dip - 0.069 * rock
  const bob = (0.002 * breath - 0.014 * run) * (1 - bend)
  body.position.y = 0.258 + 0.011 * hop + 0.016 * bound + bob - drop - lowerChest - crouch - 0.33 * Math.sin(dip)
  body.rotation.set(
    -haunch - 0.05 * hop - 0.082 * sprint * Math.cos(step - 1.08) * bounce + 0.032 * sploot + pitch + tilt,
    0,
    angle + lean + 0.036 * run * (1 - 0.8 * trot) * Math.cos(step) - 0.16 * bank,
    'ZXY',
  )
  body.scale.x = 1 + 0.014 * breath
  const wag = clamp(0.16 + 0.5 * joy + 0.58 * run + 0.5 * anticipation + 0.19 * Math.sin(t * 1.43)) * (1 - rest) * (1 - flinch)
  const swish = (1 - relaxed) * Math.sin(t * 10.8 + 2 * Math.sin(t * 2.3)) + relaxed * Math.sin(5.4 * t)
  tail.rotation.y = (1 - 0.8 * sit) * wag * swish + 0.62 * wiggle * Math.sin(beat - 0.55) - 0.5 * bank
  tail.rotation.x = 0.18 + 0.18 * wag * Math.cos(t * 9) * (1 - 0.7 * relaxed)
  rig.tag.rotation.z = -0.14 - 0.22 * run * Math.sin(step) - 0.19 * roll + 0.035 * relaxed * Math.sin(4 * t) + pet.tagSwing
  rig.tag.rotation.x = -0.28 + haunch - 0.18 * run * Math.sin(2 * step)
  // Reach back at the hip before pointing the toes to keep them skimming the grass.
  const reach = sploot + 0.8 * sploot ** 2 * (1 - sploot)
  const point = 2.2 * sploot ** 1.6
  for (const leg of legs) {
    const { s, hip, shin, foot, front, anchor } = leg
    hip.rotation.set(grounded ? 0 : front ? -0.96 * sploot : reach, 0, s * 0.22 * sploot, 'XYZ')
    shin.rotation.x = 0
    foot.rotation.y = leg.toeAngle
    foot.rotation.z = 0
    foot.rotation.x = -hip.rotation.x - shin.rotation.x + (front ? 0 : point)
    hip.position.copy(anchor)
    if (dog.roll) {
      poseLeg(leg, t, pet.belly)
    } else if ((run > 0.001 || wiggle > 0.001 || bend > 0 || rock > 0.001) && !sit && !sploot) {
      walkLeg(rig, leg, dog, run, tilt)
    } else if (sit && front) {
      // Counter the chest rotation so the forepaws stay planted.
      hip.position.applyAxisAngle(pitchAxis, haunch)
      hip.rotation.x += haunch
    } else if (sit) {
      // Fold both hind legs forward as the rump sinks.
      const hock = sploot ? Math.acos(0.36) * sit : Math.acos(1 - 0.64 * sit - 0.5 * sit * (1 - sit))
      if (sploot) {
        // Sweep the hind paws around the hips and keep the toe pads near the grass.
        const sweep = s * 1.6 * Math.sqrt(sit * sploot)
        hip.rotation.z += sweep
        foot.rotation.z = -sweep
        hip.position.y += 0.2 * sploot * sit ** 4
      }
      // Bring the hips level and keep the paws on the grass as the back tilts.
      hip.position.z -= leg.stagger * sit
      hip.position.y += 0.061 * sit
      hip.rotation.x += haunch - 1.1 * sit
      shin.rotation.x += 1.1 * sit - hock
      foot.rotation.x += hock
    }
  }
  const swayHead = (1 - rest) * (1 - curiosity.ears) * 0.031 * Math.sin(t * 1.17)
  const eyeContact = Math.max(expectant, curiosity.ears)
  const nuzzle = relaxed * (1 - roll) * (1 - hold)
  const sniff = dog.fetch.active ? 0 : dog.sniff * upright * (1 - expectant) * (1 - rest) * (1 - relaxed) * (1 - run)
  // Extend the neck along the spine as the cheek comes down to the grass.
  face.node.position.x = 0.043 * side ** 2 - 0.025 * roll
  const lower = 0.03 * sploot + 0.038 * rest + 0.055 * fore + 0.131 * roll + 0.03 * sprint * (1 - bend) - 0.016 * anticipation
  face.node.position.y = 0.19 + 0.009 * hop - lower + 0.009 * nuzzle - 0.04 * sniff + 0.02 * sit - 0.071 * bend
  face.node.position.z = 0.256 + 0.066 * sploot + 0.05 * fore + 0.072 * roll + 0.052 * sit + 0.013 * bend
  // Pivot from the upper neck, keeping the lower cheek clear of the ruff.
  // Reach along the gaze and let the skull lean toward the dipping ear.
  const alert = (1 - fore - sploot) * (1 - bend) * (1 - 0.5 * run)
  const lift = 0.02 - 0.005 * sit + 0.01 * curiosity.ears
  const forward = 0.034 + 0.012 * curiosity.ears
  const sideways = -0.04 * Math.sin(curiosity.tilt + pet.tilt)
  direction
    .set(sideways, lift, forward)
    .applyAxisAngle(vertical, dog.look)
    .applyAxisAngle(pitchAxis, haunch)
  face.node.position.addScaledVector(direction, alert)
  face.node.rotation.set(
    -0.024 +
      0.009 * breath -
      0.125 * nuzzle +
      0.25 * sniff +
      0.18 * rest +
      0.03 * hop +
      0.14 * anticipation +
      0.08 * sprint * Math.cos(step) * (1 - bend) +
      0.49 * roll +
      0.06 * sit,
    (1 - roll) * (dog.look + 0.12 * pet.back + (1 - rest) * 0.054 * Math.sin(t * 1.29)) - 0.72 * roll,
    (1 - roll) * (swayHead * (1 - relaxed) + pet.tilt) + 0.52 * roll,
    'ZYX',
  )
  face.node.rotateOnWorldAxis(vertical, -swing * 0.9)
  face.node.rotateX(0.307 * bend + 0.33 * glance)
  if (tracking) {
    // Aim from the neck, compensating for the chest dipping and banking
    // underneath it. The ball can be on either side during a skid.
    body.worldToLocal(direction.copy(dog.fetch.ball)).sub(face.node.position)
    const yaw = clamp(Math.atan2(direction.x, direction.z), -1.32, 1.32)
    const pitch = Math.atan2(-direction.y, Math.hypot(direction.x, direction.z))
    gaze.set(pitch, yaw, 0, 'YXZ')
    face.node.quaternion.slerp(waitingPose.setFromEuler(gaze), tracking)
  } else if ((dog.fetch.aiming || launch) && !dog.resting && upright === 1) {
    // Keep his eyes level even as the chest rocks under him. Let the nose
    // lift into the lob after release without tipping all the way back.
    const ball = dog.fetch.aiming ? dog.fetch.path.start : dog.fetch.ball
    face.node.getWorldPosition(direction)
    direction.subVectors(ball, direction)
    const elevation = Math.atan2(direction.y, Math.max(0.28, Math.hypot(direction.x, direction.z)))
    gaze.set(clamp(-elevation, -0.58, 0.4), dog.look, 0, 'YXZ')
    waitingPose.setFromEuler(gaze).premultiply(chest.copy(body.quaternion).invert())
    face.node.quaternion.slerp(waitingPose, dog.fetch.aiming ? anticipation : launch)
  } else if (eyeContact) {
    // Sight along the muzzle at the viewer. Undo the raised chest of a sit
    // first, so the tilt starts from level even when he's looking sideways.
    let yaw = dog.look, elevation = 0.49 * dog.fetch.overview
    if (viewer) {
      body.worldToLocal(direction.copy(viewer)).sub(face.node.position).applyAxisAngle(pitchAxis, -haunch)
      yaw = clamp(Math.atan2(direction.x, direction.z), -1.05, 1.05)
      elevation = clamp(Math.atan2(direction.y, Math.hypot(direction.x, direction.z)), -0.25, 0.66)
    }
    gaze.set(-elevation + 0.009 * breath, yaw, swayHead, 'YXZ')
    face.node.quaternion.slerp(waitingPose.setFromEuler(gaze), eyeContact)
  }
  face.node.rotateOnWorldAxis(pitchAxis, haunch)
  // Roll around the muzzle, not the body, so he never looks away to tilt.
  if (curiosity.tilt) face.node.rotateZ(curiosity.tilt)
  const blink = clamp(1 - Math.abs(((t + 0.45 * Math.sin(t * 1.03)) % 3.87) - 3.69) * 10)
  const idleBlink = pet.active || flinch > 0.01 ? 0 : blink * (1 - Math.max(relaxed, pet.eyesClosed)) ** 4
  const both = Math.max(pet.squint > 0.01 ? 0 : idleBlink, sleepy, pet.eyesClosed)
  for (const eye of face.eyes) {
    const close = Math.max(both, pet.wink(eye.s))
    eye.open.scale.y = (1 - close * 0.93) * (1 - 0.09 * smile - 0.34 * growl)
    eye.open.rotation.z = eye.s * 0.38 * growl
    eye.open.visible = close < 0.87
    eye.closed.visible = !eye.open.visible
  }
  face.ears.forEach((ear, i) => {
    const s = 2 * i - 1
    const flick = Math.pow(Math.max(0, Math.cos(t * 2.1 + i * 14.3 + 1.21 * Math.sin(t * 0.7 + i))), 19)
    // Fold back the lower ear before it touches the grass, then let both splay out.
    const fold = s < 0 ? 0.62 * side : 0
    const twitch = flick * (1 - relaxed) * (1 - anticipation) * (1 - curiosity.ears)
    const flatten = 0.095 * hop + 0.21 * twitch + 0.32 * relaxed + 0.2 * pet.ear + 0.39 * rest + 0.62 * flinch
    const spread = 0.09 * hop + 0.16 * twitch + 0.18 * relaxed + 0.022 * Math.sin(t * 3 + i)
    const bounce = 0.29 * sprint + 0.23 * bound - 0.14 * anticipation - 0.35 * brace
    const perk = curiosity.ears * (1 - flinch)
    ear.rotation.x = -(1 - roll) * (flatten + bounce - 0.15 * perk) - 1.65 * roll - fold
    ear.rotation.z = -s * ((1 - roll) * (spread + 0.11 * bound - 0.1 * (anticipation + perk)) + 0.92 * roll) - fold
  })
  const jaw = (1 - rest) * (0.018 + 0.016 * breath + 0.093 * run + 0.037 * joy)
  const opening = jaw * (1 - flinch) * (1 - smile) + (0.27 + 0.02 * breath) * smile
  const grumble = (0.057 + 0.009 * Math.sin(49 * t)) * growl
  const scoop = 0.12 * hold * (1 - grip) * bend
  face.jaw.rotation.x = opening * (1 - growl) * (1 - hold) + grumble + 0.34 * hold + scoop
  face.expression(smile, breath, growl)
  if (grip) {
    face.node.localToWorld(mouth.set(0, -0.107, 0.213))
    dog.fetch.ball.lerpVectors(dog.fetch.landing, mouth, grip)
  }
}

const mouth = new Vector3()
