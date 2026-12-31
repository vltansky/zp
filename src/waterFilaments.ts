import * as T from 'three'
import {time} from './surface.ts'
import {rainfall} from './wetness.ts'
import {nightPower} from './lampGlow.ts'
import {pulsing,waterPath,type Jet} from './sprayPlan.ts'

// The photographs resolve the sides of each arc even against pale walls.
// A thin camera-facing strip retains that core when the separate particles
// are smaller than a pixel. The last third breaks up into free drops.
const stream=new T.ShaderMaterial({
  uniforms:{time,nightPower,rainfall},
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
    uniform float time;
    attribute vec3 along;
    attribute float phase;
    attribute vec2 pump;
    varying vec2 flow;
    varying float sheen,lift;
    void main(){
      vec3 point=position;
      point.y+=pump.x*sin(1.3*time+pump.y);
      vec4 p=modelViewMatrix*vec4(point,1.);
      vec3 tangent=mat3(modelViewMatrix)*along;
      vec3 across=cross(tangent,-p.xyz);
      vec3 side=across/max(.00001,length(across));
      float t=uv.x;
      float ripple=sin(131.*t-21.*time+phase)*.57+.43*sin(77.*t-17.*time-phase);
      float radius=.015+.004*ripple+.00018*abs(p.z);
      if(pump.y>=0.){
        radius*=1.23+.74*t;
        p.xyz+=side*.038*t*t*sin(24.*t-6.*time+phase);
      }
      p.xyz+=side*(uv.y*radius+.006*t*ripple);
      gl_Position=projectionMatrix*p;
      flow=vec2(pump.y>=0.?-t:t,uv.y);
      // Match the height falloff of the drops along the continuous core.
      lift=smoothstep(.15,3.8,point.y);
      sheen=.69+.31*ripple;
    }`,
  fragmentShader:`
    uniform float nightPower,time,rainfall;
    varying vec2 flow;
    varying float sheen,lift;
    void main(){
      // Two bright edges around a clear core. Surface corrugations
      // travel down each arc and catch a narrow moving highlight.
      float ripple=sin(152.*abs(flow.x)-24.*time+sheen*3.);
      float side=flow.y+.09*ripple;
      float glint=1.-smoothstep(.04,.37,abs(side-.43));
      float edge=(1.-smoothstep(.72,1.,abs(flow.y)))*(.34+.46*abs(side)+glint*.43);
      float tail=1.-smoothstep(.55,1.,flow.x)*(.5+.5*(1.-sheen));
      if(flow.x<0.)tail=1.-smoothstep(.28,1.,-flow.x);
      vec3 tone=mix(vec3(.84,.951,1.),mix(vec3(.24,.85,1.65),vec3(.15,.29,.47),lift),nightPower);
      gl_FragColor=vec4(tone*(.62+.74*glint+.22*sheen),edge*tail*(.47+.45*sheen));
      gl_FragColor*=mix(vec4(1.),vec4(.62,.6,.58,.8),min(1.,rainfall));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

export function waterFilaments(jets:Jet[],arcs=true){
  const points:number[]=[],directions:number[]=[],phases:number[]=[],pumps:number[]=[],uv:number[]=[],tri:number[]=[]
  for(const [j,jet] of jets.entries()){
    // Keep only the rising, coherent part of vertical jets. Use the
    // same pump displacement as the particles, including jumping jets.
    const column=pulsing(jet)
    if(column?jet.crest-jet.height<.8:!arcs)continue
    const steps=column?12:32
    for(let i=0;i<=steps;i++){
      const u=i/steps,t=column?.265*u:u
      const p=waterPath(jet,t),a=waterPath(jet,t-.005),b=waterPath(jet,t+.005)
      const k=points.length/3
      for(const edge of [-1,1]){
        points.push(...p)
        directions.push(b[0]-a[0],b[1]-a[1],b[2]-a[2])
        phases.push(j*3.871)
        const lift=p[1]-jet.height-t*((jet.floor??0)-jet.height)
        pumps.push(column?lift*(jet.surge??.07):0,column?(jet.surge?Math.PI*j:2.39*j):-1)
        uv.push(u,edge)
      }
      if(i)tri.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(tri)
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('along',new T.Float32BufferAttribute(directions,3))
  geometry.setAttribute('pump',new T.Float32BufferAttribute(pumps,2))
  geometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return new T.Mesh(geometry,stream)
}
