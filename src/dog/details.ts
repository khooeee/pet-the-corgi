import {
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'

const ball = new SphereGeometry(1, 24, 16)
const smallBall = new SphereGeometry(1, 12, 8)
const materials = new Map<string, MeshStandardMaterial | MeshBasicMaterial>()
export function detail(parent: Group, geo: BufferGeometry, color: string, gloss = 0.67) {
  const key = color + gloss
  if (!materials.has(key)) {
    materials.set(
      key,
      gloss < 0 ? new MeshBasicMaterial({ color }) : new MeshStandardMaterial({ color, roughness: gloss }),
    )
  }
  const m = new Mesh(geo, materials.get(key))
  parent.add(m)
  return m
}

export function oval(
  parent: Group,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  gloss?: number,
) {
  const m = detail(parent, w < 0.02 && d < 0.025 ? smallBall : ball, color, gloss)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function arc(parent: Group, color: string, r: number, ...points: [number, number, number][]) {
  const path = new CatmullRomCurve3(points.map((v) => new Vector3(...v)))
  return detail(parent, new TubeGeometry(path, 24, r, 6, false), color)
}
