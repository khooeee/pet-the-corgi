import { Color, DoubleSide, ShaderMaterial } from 'three'
import { Ruffles } from './ruffles.ts'

export function makeCoat() {
  const ruffles = new Ruffles()
  const uniforms = {
    ginger: { value: new Color('#f1c28b') },
    saddle: { value: new Color('#c07b42') },
    centers: { value: ruffles.centers },
    sweeps: { value: ruffles.sweeps },
  }
  const layer = (fur: boolean) =>
    new ShaderMaterial({
      uniforms,
      side: DoubleSide,
      transparent: fur,
      depthWrite: !fur,
      forceSinglePass: true,
      defines: { SPOTS: ruffles.centers.length, FUR: fur },
      vertexShader: `
      attribute vec4 coat;
      varying vec3 tint;
      #ifdef FUR
        attribute vec3 fiber;
        varying vec2 strand;
      #endif
      uniform vec3 ginger, saddle;
      uniform vec4 centers[SPOTS];
      uniform vec3 sweeps[SPOTS];
      void main(){
        vec3 n = normalize(mat3(modelMatrix)*normal);
        vec3 world = (modelMatrix*vec4(position,1.)).xyz;
        vec3 v = normalize(cameraPosition-world);
        vec3 l = normalize(vec3(.78,.65,-.56));
        // Press the coat, then lift and spread the tips in a soft travelling wave.
        vec3 comb = vec3(0.);
        float press = 0., lift = 0.;
        for (int i=0; i<SPOTS; ++i) {
          if (centers[i].w >= 1.) continue;
          vec3 delta = world-centers[i].xyz;
          const float radius = .12;
          if (dot(delta,delta) >= radius*radius) continue;
          float r = length(delta)/radius;
          float weight = 1.-smoothstep(.15,1.,r);
          float t = centers[i].w-.24*r;
          float push = weight*smoothstep(0.,.12,t)*(1.-smoothstep(.14,.45,t));
          float spring = weight*smoothstep(.16,.4,t)*(1.-smoothstep(.4,.76,t));
          press = max(press,push);
          lift = max(lift,spring);
          vec3 tangent = delta-n*dot(delta,n);
          vec3 outward = tangent/max(.022,length(tangent));
          comb += outward*(push-.28*spring) + sweeps[i]*push;
        }
        comb -= n*dot(n,comb);
        comb /= max(1.,length(comb));
        // Light the resting coat so a pat moves the hairs without changing their color.
        vec3 offset = -n*.0025*press;
        float tip = 0.;
        #ifdef FUR
          strand = fiber.xy;
          tip = fiber.y;
          // Keep roots planted and let short hairs move less than the fluffy ruff.
          float bend = tip*clamp(fiber.z/.03,.32,1.);
          offset += bend*(.021*comb + n*(.015*lift-.006*press));
        #endif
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
        gl_Position = projectionMatrix*viewMatrix*vec4(world+offset,1.);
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
  return { skin: layer(false), fur: layer(true), uniforms, ruffles }
}
export type Coat = ReturnType<typeof makeCoat>
