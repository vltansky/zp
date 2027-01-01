import * as T from 'three'
import {snowRooms,snowShelter} from './snowShelter.ts'
import {snowRule} from './snowCover.ts'
import {rainBlend} from './rain.ts'

// Frost makes breath and exhaust visible. One small ring of soft puffs serves
// the player, the people around and the cars; nothing is allocated per puff.
const slots=160
export type Mouth={x:number;y:number;z:number;yaw:number;key:object;warm:'breath'|'exhaust'|'spray'|'drift'|'branch'|'steam'|'burst';pace:number;track?:number;force?:number;sampleY?:()=>number}

export class Breath{
  readonly group=new T.Group()
  private geometry=new T.InstancedBufferGeometry()
  private from=new T.InstancedBufferAttribute(new Float32Array(slots*4).fill(-99),4).setUsage(T.DynamicDrawUsage)
  private push=new T.InstancedBufferAttribute(new Float32Array(slots*4),4).setUsage(T.DynamicDrawUsage)
  private powder=new T.InstancedBufferAttribute(new Float32Array(slots),1).setUsage(T.DynamicDrawUsage)
  private uniforms={snowRooms,snowRule,clock:{value:0},tint:{value:new T.Color()}}
  private next=new WeakMap<object,number>()
  private cursor=0
  private seconds=0
  constructor(){
    const g=this.geometry
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    g.setAttribute('from',this.from);g.setAttribute('push',this.push)
    g.setAttribute('powder',this.powder)
    g.instanceCount=slots
    const m=new T.ShaderMaterial({...rainBlend,uniforms:this.uniforms,vertexShader:`
      ${snowShelter}
      attribute float powder;
      attribute vec4 from,push;
      uniform float clock;
      varying vec2 st;varying float thin;
      void main(){
        // push.w is the life in seconds; exhaust lives and spreads longer.
        gl_Position=vec4(2.,2.,2.,1.);
        if(push.w<=0.)return;
        float age=(clock-from.w)/push.w;
        if(age<0.||age>=1.)return;
        st=position.xy;
        vec3 at=from.xyz+push.xyz*(1.-exp(-2.6*age))+vec3(-.12,.16,.08)*age*push.w;
        float size=mix(.035,.17,sqrt(max(age,0.)))*push.w/1.5;
        thin=(1.-age)*(1.-age)*smoothstep(0.,.08,age)*smoothstep(.25,.7,length(cameraPosition-at));
        // A breath is gone within an arm's length, before it hides the face.
        // One's own is thinner still, or it fogs the whole view.
        if(push.w<1.&&powder==0.)thin*=.62*mix(.35,1.,smoothstep(.7,1.6,length(cameraPosition-at)));
        vec2 radius=vec2(size);
        if(powder<0.){
          // Condensation rises from the lid, then the wind carries it apart.
          radius*=vec2(1.42,1.9);
          thin*=.64;
        }else if(powder>0.){
          at=from.xyz+push.xyz*age;
          // Heavy lumps of a broken drift fall back, light powder hangs.
          if(powder>=3.)at.y-=(powder>3.5?.9:2.6)*age*age;
          if(underRoof(at)||underRoof(from.xyz))return;
          bool low=powder==2.;
          radius=(low?vec2(2.4,.22):vec2(.58,.38))*(.5+age);
          if(powder>=3.)radius=vec2(powder>3.5?.62:.26)*(.45+1.5*age);
          thin=(low?.38:powder>=3.?2.3:.88)*smoothstep(0.,.16,age)*(1.-smoothstep(.18,1.,age))*smoothstep(.6,2.,length(cameraPosition-at));
        }
        vec4 eye=viewMatrix*vec4(at,1.);
        eye.xy+=position.xy*radius;
        gl_Position=projectionMatrix*eye;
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
      // A burst answers a blow, so it never waits for its turn.
      if(due===undefined&&m.pace){this.next.set(m.key,this.seconds+Math.random()*m.pace);continue}
      if(due!==undefined&&this.seconds<due)continue
      this.next.set(m.key,this.seconds+m.pace*(.85+.3*Math.random()))
      const y=m.sampleY?m.sampleY():m.y
      const s=Math.sin(m.yaw),c=-Math.cos(m.yaw),back=m.warm==='exhaust'
      const spray=m.warm==='spray',drift=m.warm==='drift',branch=m.warm==='branch',steam=m.warm==='steam',burst=m.warm==='burst'
      for(let k=0;k<(burst?m.force?6:2:spray?2:back||drift||branch||steam?1:3);k++){
        const i=this.cursor++%slots,speed=(back?-.7:.36)*(.8+.4*Math.random())
        this.powder.setX(i,steam?-1:burst?m.force&&k%2?4:3:drift?2:spray||branch?1:0)
        if(steam){
          this.from.setXYZW(i,m.x,y,m.z,this.seconds)
          this.push.setXYZW(i,-.13+Math.random()*.18,.76+Math.random()*.35,.12-Math.random()*.17,2.45)
          continue
        }
        if(burst){
          // Force runs from a slow push to a fast car; its sign is the way it goes.
          const f=m.force??0,wide=f?1.7:.5,across=(Math.random()-.5)*wide,up=f?.9+2.3*Math.abs(f)*Math.random():.35+.4*Math.random()
          this.from.setXYZW(i,m.x-c*across,y,m.z+s*across,this.seconds)
          const ahead=f*4.5+(f?0:.35),out=across*(f?1.9:1.2)
          this.push.setXYZW(i,s*ahead-c*out,up,c*ahead+s*out,f?1.05:.7)
          continue
        }
        if(spray||drift||branch){
          const side=spray?(k?1:-1):0
          this.from.setXYZW(i,m.x-c*(m.track??.7)*side,y,m.z+s*(m.track??.7)*side,this.seconds)
          if(spray)this.push.setXYZW(i,-s*.78-c*.48*side,.36,-c*.78+s*.48*side,.64)
          else if(branch)this.push.setXYZW(i,-.8,-2.3,.48,1.3)
          else this.push.setXYZW(i,-4.2,.08,2.5,1.85)
          continue
        }
        this.from.setXYZW(i,m.x,y,m.z,this.seconds+(back?0:k*.13))
        this.push.setXYZW(i,s*speed+(Math.random()-.5)*.12,(Math.random()-.4)*.12,c*speed+(Math.random()-.5)*.12,back?2.3:.95)
      }
      wrote=true
    }
    if(wrote)this.powder.needsUpdate=this.from.needsUpdate=this.push.needsUpdate=true
  }
}
