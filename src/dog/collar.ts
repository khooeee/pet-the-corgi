import { CatmullRomCurve3, Group, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { detail, oval } from './details.ts'

export function collar(body: Group) {
  // Follow the slope of the shoulders and let the edges sink into the ruff.
  const side = [
    new Vector3(0.063, 0.052, 0.336),
    new Vector3(0.104, 0.076, 0.285),
    new Vector3(0.113, 0.11, 0.216),
    new Vector3(0.09, 0.144, 0.158),
    new Vector3(0.057, 0.16, 0.122),
  ]
  const path = new CatmullRomCurve3(
    [
      new Vector3(0, 0.039, 0.357),
      ...side,
      new Vector3(0, 0.164, 0.108),
      ...side.map((p) => new Vector3(-p.x, p.y, p.z)).reverse(),
    ],
    true,
  )
  const strap = detail(body, new TubeGeometry(path, 88, 0.006, 10, true), '#352d24', 0.72)
  strap.userData.zone = 'back'
  const tag = new Group()
  body.add(tag)
  tag.position.copy(path.getPointAt(0.094))
  tag.rotation.y = 0.57
  const loop = detail(tag, new TorusGeometry(0.009, 0.0019, 8, 22), '#dfbb75', 0.31)
  loop.position.set(0, -0.008, 0.008)
  oval(tag, '#906332', 0, -0.031, 0.014, 0.015, 0.018, 0.003, 0.3)
  oval(tag, '#deb16a', 0, -0.031, 0.016, 0.013, 0.016, 0.002, 0.27)
  oval(tag, '#604525', 0, -0.02, 0.018, 0.002, 0.002, 0.001)
  for (const part of tag.children) part.userData.zone = 'back'
  return tag
}
