import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three'

export const coats = [
  ['#edbd85', '#d3975f'],
  ['#b9652c', '#241c1d'],
  ['#e8af67', '#c77e40'],
  ['#af5120', '#733d22'],
]
export function makeCoat(id: number) {
  const [base, back] = coats[id]
  return new ShaderMaterial({
    uniforms: {
      ginger: { value: new Color(base) },
      saddle: { value: new Color(back) },
      touch: { value: new Vector3(0, -20, 0) },
      stroke: { value: new Vector3() },
    },
    side: DoubleSide,
    vertexShader: `
      attribute vec4 coat;
      attribute float tip;
      uniform vec3 ginger, saddle, touch, stroke;
      varying vec3 tint;
      void main(){
        vec3 n = normalize(mat3(modelMatrix)*normal);
        vec3 world = (modelMatrix*vec4(position,1.)).xyz;
        vec3 v = normalize(cameraPosition-world);
        vec3 l = normalize(vec3(.78,.65,-.56));
        float spot = 1.-smoothstep(.02,.105,length(world-touch));
        world += spot*(tip*stroke - n*(.002+tip*.006));
        vec3 c = mix(ginger,saddle,coat.y);
        c = mix(c,vec3(1.,.944,.838),coat.x);
        c = mix(c,vec3(.68,.266,.191),coat.z);
        float rim = pow(1.-clamp(dot(n,v),0.,1.),3.);
        float lit = max(0.,dot(n,l));
        vec3 fill = vec3(.80,.83,.88)*(.88+.22*n.y);
        tint = c * coat.w * (fill + lit*vec3(.68,.52,.26));
        tint += (rim*.52+tip*.12)*smoothstep(-.32,.74,dot(n,l))*vec3(1.,.72,.39);
        tint *= mix(.53,1.,smoothstep(.0,.16,world.y));
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor = vec4(tint,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}
