import {
  CatmullRomCurve3, CircleGeometry, Mesh, MeshStandardMaterial, ShaderMaterial,
  SphereGeometry, TubeGeometry, Vector3, type Scene,
} from 'three'
import type { Fetch } from '../play/fetch.ts'

export function tennisBall(scene: Scene, game: Fetch) {
  const r = game.radius
  const ball = new Mesh(new SphereGeometry(r, 40, 28), new MeshStandardMaterial({
    color: '#f15119', roughness: 0.88,
  }))
  const points = Array.from({ length: 96 }, (_, i) => {
    const a = i * Math.PI / 48
    const lat = 0.84 * Math.cos(2 * a)
    return new Vector3(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat)).multiplyScalar(r)
  })
  ball.add(new Mesh(
    new TubeGeometry(new CatmullRomCurve3(points, true), 128, 0.0026, 6, true),
    new MeshStandardMaterial({ color: '#fff4c7' }),
  ))
  const shadow = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float strength;
      varying vec2 p;
      void main(){
        gl_FragColor=vec4(.10,.08,.04,strength*(1.-smoothstep(.1,1.,length(p))));
      }`,
  }))
  shadow.renderOrder = -10
  scene.add(ball, shadow)
  function update() {
    ball.visible = game.phase !== 'idle'
    shadow.visible = ball.visible && !game.aiming
    ball.position.copy(game.aiming ? game.path.start : game.ball)
    ball.rotation.set(game.spin, 0.3, 0.6)
    const height = Math.max(0, game.ball.y - r)
    shadow.position.set(game.ball.x - height * 0.35, 0.002, game.ball.z + height * 0.22)
    shadow.scale.setScalar(0.087 + 0.12 * height)
    shadow.material.uniforms.strength.value = 0.56 / (1 + height * 6)
  }
  update()
  return { ball, update }
}
