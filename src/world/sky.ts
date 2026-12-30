import { BackSide, Mesh, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader } from 'three'

export async function sky(url: string) {
  const view = await new TextureLoader().loadAsync(url)
  view.colorSpace = SRGBColorSpace
  const globe = new Mesh(
    new SphereGeometry(55, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { panorama: { value: view } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec3 ray;
      uniform sampler2D panorama;
      void main(){
        vec3 r = normalize(ray);
        float a = atan(r.x,-r.z);
        float u = .5+.499*sin(a+.31*sin(2.*a));
        float v = .355+1.49*r.y;
        vec3 color = texture2D(panorama,vec2(u,v),.68).rgb;
        color = mix(color,vec3(.21,.415,.69),smoothstep(.835,1.23,v));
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
