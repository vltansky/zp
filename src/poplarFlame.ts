import * as T from 'three'
import {random} from './geography.ts'
import {rainBlend} from './rain.ts'
import {speed,type Front} from './poplarBurn.ts'
import type {Bank} from './poplarPlan.ts'

// Each sample is a small tongue of flame,
// with a tapering tip drifting downwind as the base dies away.
const samples=64,capacity=24*samples
export function poplarFlame(){
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const shape=new T.BufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('shape',shape)
  const pixels={value:1}
  const mesh=new T.Points(geometry,new T.ShaderMaterial({
    ...rainBlend,uniforms:{pixels},
    vertexShader:`
      attribute vec2 shape;
      uniform float pixels;
      varying vec2 flame;
      void main(){
        flame=shape;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        gl_PointSize=clamp(shape.x*pixels*abs(projectionMatrix[1][1])*.5/max(.2,gl_Position.w),1.,128.);
      }`,
    fragmentShader:`
      varying vec2 flame;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float h=.5-.5*q.y;
        q.x+=h*(.22*sin(flame.y+5.*h)+.21*sin(9.*h-flame.y)+.19);
        float edge=length(vec2(q.x*(1.25+2.8*h),q.y+.13));
        float core=1.-smoothstep(.03,.84,edge);
        float halo=max(0.,1.-dot(q,q));
        vec3 heat=mix(vec3(2.7,.21,.006),vec3(7.,3.55,.32),core*core*(1.-h));
        gl_FragColor=vec4(heat,(core*.79+halo*halo*.17)*smoothstep(0.,.075,flame.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Poplar flash'
  mesh.visible=false
  // Share samples across the live front instead of starving later branches.
  let n=0,stride=1
  function begin(fronts:number){
    stride=Math.max(1,Math.ceil(fronts*samples/capacity))
  }
  function add(b:Bank,f:Front,age:number,y:number){
    if(n>=capacity||age>.44+.074+(.4*f.length+Math.abs(f.offset))/speed)return
    const roll=random(531+Math.floor(b.seed*5000))
    for(let i=0;i<samples&&n<capacity;i+=stride){
      const t=((i+roll()*Math.min(samples-i,stride))/samples-.5)*.8,across=(roll()-roll())*.19*b.width/f.length
      const seed=roll(),a=age-Math.abs(t*f.length-f.offset)/speed-.074*seed
      if(a<0||a>.44)continue
      const phase=seed*45+a*19
      const size=(.12+.25*seed)*(.74+.34*b.width)*Math.min(1,a*19)*Math.pow(1-a/.44,1.6)*(.85+.15*Math.sin(phase))
      const x=b.x+b.dx*t-b.dz*across,z=b.z+b.dz*t+b.dx*across
      position.setXYZ(n,x-.09*a,y+.27*size+.06*a,z+.054*a)
      shape.setXY(n++,size,phase)
    }
  }
  function flush(height:number){
    mesh.visible=n>0
    if(n){
      pixels.value=height
      geometry.setDrawRange(0,n)
      position.needsUpdate=shape.needsUpdate=true
      geometry.boundingSphere=null
    }
    n=0
  }
  return {mesh,begin,add,flush}
}
