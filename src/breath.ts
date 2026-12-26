import * as T from 'three'
import {rainBlend} from './rain.ts'

// Frost makes breath and exhaust visible. One small ring of soft puffs serves
// the player, the people around and the cars; nothing is allocated per puff.
const slots=72
export type Mouth={x:number;y:number;z:number;yaw:number;key:object;warm:'breath'|'exhaust';pace:number}

export class Breath{
  readonly group=new T.Group()
  private geometry=new T.InstancedBufferGeometry()
  private from=new T.InstancedBufferAttribute(new Float32Array(slots*4).fill(-99),4).setUsage(T.DynamicDrawUsage)
  private push=new T.InstancedBufferAttribute(new Float32Array(slots*4),4).setUsage(T.DynamicDrawUsage)
  private uniforms={clock:{value:0},tint:{value:new T.Color()}}
  private next=new WeakMap<object,number>()
  private cursor=0
  private seconds=0
  constructor(){
    const g=this.geometry
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    g.setAttribute('from',this.from);g.setAttribute('push',this.push)
    g.instanceCount=slots
    const m=new T.ShaderMaterial({...rainBlend,uniforms:this.uniforms,vertexShader:`
      attribute vec4 from,push;
      uniform float clock;
      varying vec2 st;varying float thin;
      void main(){
        // push.w is the life in seconds; exhaust lives and spreads longer.
        float age=(clock-from.w)/push.w;
        st=position.xy;
        vec3 at=from.xyz+push.xyz*(1.-exp(-2.6*age))+vec3(-.12,.16,.08)*age*push.w;
        float size=mix(.035,.17,sqrt(max(age,0.)))*push.w/1.5;
        thin=(1.-age)*(1.-age)*smoothstep(0.,.08,age)*smoothstep(.25,.7,length(cameraPosition-at));
        vec4 eye=viewMatrix*vec4(at,1.);
        eye.xy+=position.xy*size;
        gl_Position=age>=0.&&age<1.?projectionMatrix*eye:vec4(2.,2.,2.,1.);
      }`,fragmentShader:`
      uniform vec3 tint;
      varying vec2 st;varying float thin;
      void main(){
        float body=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(tint,.34*body*body*thin);
        if(gl_FragColor.a<.003)discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    // The first mouth is the player's; nobody farther than 40 m breathes.
    g.boundingSphere=new T.Sphere(new T.Vector3(),45)
    const mesh=new T.Mesh(g,m)
    mesh.name='Breath in the frost'
    mesh.renderOrder=4
    this.group.add(mesh)
  }
  frame(dt:number,light:number,mouths:Iterable<Mouth>){
    if(dt<=0)return
    this.seconds+=dt
    this.uniforms.clock.value=this.seconds
    this.uniforms.tint.value.setRGB(.16+.62*light,.18+.64*light,.23+.67*light)
    let wrote=false,first=true
    for(const m of mouths){
      if(first){this.geometry.boundingSphere!.center.set(m.x,m.y,m.z);first=false}
      const due=this.next.get(m.key)
      if(due===undefined){this.next.set(m.key,this.seconds+Math.random()*m.pace);continue}
      if(this.seconds<due)continue
      this.next.set(m.key,this.seconds+m.pace*(.85+.3*Math.random()))
      const s=Math.sin(m.yaw),c=-Math.cos(m.yaw),back=m.warm==='exhaust'
      for(let k=0;k<(back?1:3);k++){
        const i=this.cursor++%slots,speed=(back?-.7:.42)*(.8+.4*Math.random())
        this.from.setXYZW(i,m.x,m.y,m.z,this.seconds+(back?0:k*.09))
        this.push.setXYZW(i,s*speed+(Math.random()-.5)*.12,(Math.random()-.4)*.12,c*speed+(Math.random()-.5)*.12,back?2.3:1.35)
      }
      wrote=true
    }
    if(wrote)this.from.needsUpdate=this.push.needsUpdate=true
  }
}
