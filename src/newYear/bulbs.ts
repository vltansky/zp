import * as T from 'three'
import {lightBlend,nightPower} from '../lampGlow.ts'

// Every fairy light of the city is a point: a small hot core in a soft halo.
// They burn all day in December and carry the picture after dark.
// Cameras of car reflections have a negative angle, hence abs() in the shader.
const clock={value:0},pixels={value:720}
export const tickBulbs=(seconds:number)=>{clock.value=seconds%3600}

const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,...lightBlend,
  uniforms:{clock,pixels,nightPower},
  vertexShader:`
    attribute vec4 lamp;
    attribute vec2 beat;
    uniform float clock,pixels,nightPower;
    varying vec3 colour;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      float reach=-eye.z;
      gl_Position=projectionMatrix*eye;
      float wide=lamp.w*abs(projectionMatrix[1][1])*.5*pixels/max(reach,.2);
      gl_PointSize=max(wide,3.);
      // A bulb smaller than its dot keeps only its share of the light.
      float share=pow(min(1.,wide/3.),1.3);
      // beat.x is the phase, beat.y how deep it breathes.
      float pulse=1.-beat.y*(.5+.5*sin(clock*2.4+beat.x*6.2832));
      colour=lamp.rgb*pulse*share*mix(.5,1.,nightPower)*(1.-smoothstep(420.,560.,reach));
    }`,
  fragmentShader:`
    varying vec3 colour;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=dot(p,p);
      if(r>1.)discard;
      float core=exp(-46.*r),halo=.16*exp(-5.*r)*(1.-r);
      gl_FragColor=vec4(colour*halo*2.4+mix(colour,vec3(1.),.45)*core*3.2,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

const size=new T.Vector2()
/** Collects bulbs and hands them over as one draw. */
export class Bulbs{
  private at:number[]=[]
  private lamp:number[]=[]
  private beat:number[]=[]
  get count(){return this.at.length/3}
  add(x:number,y:number,z:number,colour:T.Color,wide=.5,phase=0,depth=0){
    this.at.push(x,y,z);this.lamp.push(colour.r,colour.g,colour.b,wide);this.beat.push(phase,depth)
  }
  /** A cable between two points, sagging in the middle, a bulb every `step` metres. */
  swag(a:readonly number[],b:readonly number[],sag:number,step:number,colours:readonly T.Color[],wide=.42){
    const n=Math.max(2,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/step))
    for(let i=0;i<=n;i++){
      const t=i/n
      this.add(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t,colours[i%colours.length],wide,i*.37%1,.35)
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.at,3))
    g.setAttribute('lamp',new T.Float32BufferAttribute(this.lamp,4))
    g.setAttribute('beat',new T.Float32BufferAttribute(this.beat,2))
    return g
  }
  points(name:string){
    const p=bulbPoints(this.geometry())
    p.name=name
    return p
  }
}
export function bulbPoints(g:T.BufferGeometry){
  const p=new T.Points(g,material)
  p.renderOrder=2
  p.onBeforeRender=renderer=>{pixels.value=renderer.getDrawingBufferSize(size).y}
  return p
}
export const festive={
  white:new T.Color(1,.78,.45),ice:new T.Color(.75,.88,1),blue:new T.Color(.1,.28,1),
  red:new T.Color(1,.08,.05),green:new T.Color(.1,.9,.2),gold:new T.Color(1,.55,.12)
}
