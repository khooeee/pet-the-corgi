import { BackSide, Mesh, MirroredRepeatWrapping, ShaderMaterial, SRGBColorSpace, TextureLoader } from 'three'
import { horizon } from './horizon.ts'

export async function sky(url: string) {
  const view = await new TextureLoader().loadAsync(url)
  view.colorSpace = SRGBColorSpace
  view.wrapS = MirroredRepeatWrapping
  const { geometry, scale, overlap } = horizon()
  const globe = new Mesh(
    geometry,
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { panorama: { value: view }, scale: { value: scale }, overlap: { value: overlap } },
      vertexShader: `
      varying vec3 ray;
      attribute vec3 horizon;
      varying vec3 strip;
      void main(){
        ray = position;
        strip = horizon;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec3 ray;
      varying vec3 strip;
      uniform sampler2D panorama;
      uniform float scale, overlap;
      void main(){
        vec3 r = normalize(ray);
        float v = .355+scale*r.y;
        // Align the ridge behind the sunlit oak. Blend clouds over a wider
        // angle than the trees so their soft edges continue across the join.
        float ridge = .023*smoothstep(.936,.99,strip.x)*smoothstep(.39,.508,v);
        float feather = mix(1.,overlap,smoothstep(.68,.84,v));
        vec3 a = texture2D(panorama,vec2(strip.x,v+ridge),.68).rgb;
        vec3 b = texture2D(panorama,vec2(strip.y,v),.68).rgb;
        vec3 color = mix(a,b,smoothstep(-feather,feather,strip.z));
        color = mix(color,vec3(.21,.415,.69),smoothstep(.835,1.,v));
        color = mix(color,vec3(.46,.456,.071),1.-smoothstep(.02,.33,v));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  )
  globe.renderOrder = -100
  return globe
}
