import * as T from 'three'
import {time} from './surface.ts'
import {nightPower} from './lampGlow.ts'
import {waterPath,type Jet} from './sprayPlan.ts'

// The photographs resolve the sides of each arc even against pale walls.
// A thin camera-facing strip retains that core when the separate particles
// are smaller than a pixel. The last third breaks up into free drops.
const stream=new T.ShaderMaterial({
  uniforms:{time,nightPower},
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
    uniform float time;
    attribute vec3 along;
    attribute float phase;
    varying vec2 flow;
    varying float sheen;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      vec3 tangent=mat3(modelViewMatrix)*along;
      vec3 side=normalize(cross(tangent,-p.xyz));
      float t=uv.x;
      float ripple=sin(131.*t-21.*time+phase)*.57+.43*sin(77.*t-17.*time-phase);
      float radius=.010+.0036*ripple+.00012*abs(p.z);
      p.xyz+=side*(uv.y*radius+.006*t*ripple);
      gl_Position=projectionMatrix*p;
      flow=uv;
      sheen=.69+.31*ripple;
    }`,
  fragmentShader:`
    uniform float nightPower;
    varying vec2 flow;
    varying float sheen;
    void main(){
      float edge=1.-smoothstep(.37,1.,abs(flow.y));
      float tail=1.-smoothstep(.55,1.,flow.x)*(.5+.5*(1.-sheen));
      vec3 tone=mix(vec3(.84,.951,1.),vec3(.35,.67,1.27),nightPower);
      gl_FragColor=vec4(tone,edge*tail*sheen*.73);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

export function waterFilaments(jets:Jet[]){
  const points:number[]=[],directions:number[]=[],phases:number[]=[],uv:number[]=[],tri:number[]=[]
  for(const [j,jet] of jets.entries()){
    if(Math.hypot(jet.dx,jet.dz)<2)continue
    for(let i=0;i<=32;i++){
      const t=i/32
      const p=waterPath(jet,t),a=waterPath(jet,t-.005),b=waterPath(jet,t+.005)
      const k=points.length/3
      for(const edge of [-1,1]){
        points.push(...p)
        directions.push(b[0]-a[0],b[1]-a[1],b[2]-a[2])
        phases.push(j*3.871)
        uv.push(t,edge)
      }
      if(i)tri.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(tri)
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('along',new T.Float32BufferAttribute(directions,3))
  geometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return new T.Mesh(geometry,stream)
}
