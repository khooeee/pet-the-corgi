import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three'

export function makeCoat() {
  const uniforms = {
    ginger: { value: new Color('#f1c28b') },
    saddle: { value: new Color('#c07b42') },
    touch: { value: new Vector3(0, -20, 0) },
    stroke: { value: new Vector3() },
  }
  const layer = (fur: boolean) =>
    new ShaderMaterial({
      uniforms,
      side: DoubleSide,
      transparent: fur,
      depthWrite: !fur,
      forceSinglePass: true,
      defines: fur ? { FUR: 1 } : {},
      vertexShader: `
      attribute vec4 coat;
      varying vec3 tint;
      #ifdef FUR
        attribute vec2 fiber;
        varying vec2 strand;
      #endif
      uniform vec3 ginger, saddle, touch, stroke;
      void main(){
        vec3 n = normalize(mat3(modelMatrix)*normal);
        vec3 world = (modelMatrix*vec4(position,1.)).xyz;
        vec3 v = normalize(cameraPosition-world);
        vec3 l = normalize(vec3(.78,.65,-.56));
        float spot = 1.-smoothstep(.015,.095,length(world-touch));
        float tip = 0.;
        #ifdef FUR
          strand = fiber;
          tip = fiber.y;
        #endif
        world += spot*(tip*stroke - n*(.0015+tip*.005));
        vec3 c = mix(ginger,saddle,coat.y);
        c = mix(c,vec3(.985,.945,.87),coat.x);
        c = mix(c,vec3(.43,.18,.125),coat.z);
        float rim = pow(1.-min(1.,abs(dot(n,v))),3.);
        float sun = smoothstep(-.18,1.,dot(n,l));
        vec3 sky = mix(vec3(.45,.39,.32),vec3(.94,.98,1.05),n.y*.5+.5);
        float bounce = .13*max(0.,dot(n,normalize(vec3(-.5,.2,1.))));
        tint = c*coat.w*(sky+bounce+vec3(.52,.39,.21)*sun);
        tint += (rim*.23+tip*.06)*sun*vec3(1.,.79,.5);
        tint *= mix(.56,1.,smoothstep(.0,.135,world.y));
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
      fragmentShader: `
      varying vec3 tint;
      #ifdef FUR
        varying vec2 strand;
      #endif
      void main(){
        float opacity = 1.;
        #ifdef FUR
          float edge = 1.-smoothstep(.03,1.,abs(strand.x));
          opacity = .82*edge*(1.-smoothstep(.36,1.,strand.y));
        #endif
        gl_FragColor = vec4(tint,opacity);
        #include <colorspace_fragment>
      }
    `,
    })
  return { skin: layer(false), fur: layer(true), uniforms }
}
export type Coat = ReturnType<typeof makeCoat>
