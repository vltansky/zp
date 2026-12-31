import * as T from 'three'
import {device} from './deviceProfile.ts'
import {headBeam} from './lampGlow.ts'
import {rainRule,snowRooms,snowShelter} from './snowShelter.ts'
import {rainfall} from './wetness.ts'

// Falling rain and its splashes. The streaks live in the vertex shader: one
// static buffer wraps around the camera and only a few uniforms change, so a
// downpour costs no buffer uploads.
const box=new T.Vector3(22,15,22)
// Metres per second. The slant is the prevailing summer wind, not a gust map.
const fall=new T.Vector3(-1.5,-9.2,.9)
const stormFall=new T.Vector3(-4.6,-11.5,2.6)
// Real drops are thin, so rain needs many of them. Each covers less than half
// the pixels of the old wide strokes, and the total stays below what it was.
const streaks=device.mobile?[2400,4500,6200]:[4000,8400,12800]
const crowns=device.mobile?[0,70,110]:[0,170,260]
const life=.34

export const rainBlend={transparent:true,depthWrite:false,
  // optics.ts keeps its wet-road and water masks in the HDR alpha channel.
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor} as const

// Lamps and the player's beams light drops next to them, which is what makes
// night rain visible at all.
export const lampLight=`
uniform vec3 lampAt[4];
uniform float lampPower[4];
uniform vec3 beamAt,beamDir;
uniform float beam;
vec3 nearLight(vec3 at){
  vec3 lit=vec3(0.);
  for(int i=0;i<4;i++){
    vec3 d=at-lampAt[i];
    lit+=vec3(1.,.66,.3)*lampPower[i]/(1.+dot(d,d)*.16);
  }
  vec3 b=at-beamAt;
  float l=length(b);
  lit+=vec3(1.,.93,.8)*beam*smoothstep(.8,.97,dot(b/max(l,.01),beamDir))*smoothstep(.2,1.4,l)/(1.+l*l*.03);
  return lit;
}`

export type Shell={x:number;y:number;z:number;yaw:number;half:number;length:number}

export class Rain{
  group=new T.Group()
  private readonly random:()=>number
  private uniforms={
    snowRule:rainRule,snowRooms,
    shift:{value:new T.Vector3()},box:{value:box},streak:{value:new T.Vector3()},pixel:{value:.0015},
    tint:{value:new T.Color()},body:{value:.3},gust:{value:0},clock:{value:0},
    shell:{value:new T.Vector4(1,0,0,0)},shellAt:{value:new T.Vector3()},
    lampAt:{value:Array.from({length:4},()=>new T.Vector3())},lampPower:{value:[0,0,0,0]},
    beamAt:{value:new T.Vector3()},beamDir:headBeam.aim,beam:{value:0}
  }
  private drops:T.InstancedBufferGeometry
  private splashes:T.InstancedBufferGeometry
  private landed:T.InstancedBufferAttribute
  private cursor=0
  private owed=0
  private speed=new T.Vector3()
  private velocity=new T.Vector3()
  private travel=new T.Vector3()
  private last=new T.Vector3(NaN)
  private offset=new T.Vector3()
  constructor(random:()=>number=Math.random){
    this.random=random
    const quad=(count:number)=>{
      const g=new T.InstancedBufferGeometry()
      // x is the side of the streak, y runs from its head to its tail.
      g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
      g.setIndex([0,1,2,2,1,3])
      g.instanceCount=count
      return g
    }
    this.drops=quad(0)
    const seeds=new Float32Array(streaks[2]*4)
    for(let i=0;i<seeds.length;i++)seeds[i]=random()
    this.drops.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
    const rain=new T.ShaderMaterial({...rainBlend,side:T.DoubleSide,uniforms:this.uniforms,vertexShader:`
      attribute vec4 seed;
      uniform vec3 shift,box,streak,tint,shellAt;
      uniform vec4 shell;
      uniform float pixel,body;
      varying vec2 st;
      varying vec4 tone;
      ${lampLight}
      ${snowShelter}
      void main(){
        // Offsets from the camera. The volume wraps, so drops keep their
        // place in the street while the player moves through them.
        vec3 p=mod(seed.xyz*box+shift,box)-.5*box;
        p.y+=2.5;
        float reach=length(p),length_=.65+.7*seed.w;
        vec3 head=mat3(viewMatrix)*p,tail=mat3(viewMatrix)*(p-streak*length_);
        vec3 along=tail-head;
        vec3 side=normalize(cross(along,head)+vec3(1e-5,0.,0.));
        // Never thinner than a pixel. The lost width becomes transparency, so
        // rain dissolves into the haze instead of ending as white hairs.
        float width=.0011+.0012*seed.w,shown=max(width,pixel*reach*.5);
        float fade=smoothstep(.5,1.5,reach)*(1.-smoothstep(.44,.54,reach/box.x));
        vec3 inside=p-shellAt;
        vec2 local=abs(vec2(inside.x*shell.x+inside.z*shell.y,inside.z*shell.x-inside.x*shell.y));
        if(local.x<shell.z&&local.y<shell.w&&abs(inside.y)<3.6)fade=0.;
        // The head is the lowest point, so a streak above a roof stays whole.
        // The listed roofs end a little below the real eaves; reach up to them.
        if(fade>0.&&underRoof(cameraPosition+p-vec3(0.,.25,0.)))fade=0.;
        vec3 lit=nearLight(cameraPosition+p);
        float glow=max(lit.r,lit.b);
        tone=vec4(tint+lit,fade*min(1.,1.35*sqrt(width/shown))*clamp(body+glow*.5,0.,.85));
        st=position.xy;
        vec3 at=head+along*position.y+side*position.x*shown;
        gl_Position=fade>0.?projectionMatrix*vec4(at,1.):vec4(2.,2.,2.,1.);
      }`,fragmentShader:`
      varying vec2 st;
      varying vec4 tone;
      void main(){
        // An open shutter smears a drop evenly and softens both ends.
        // Multisampling evaluates edge pixels outside the quad. Unclamped, that
        // gave negative opacity and black dashes beside every bright line.
        float edge=max(0.,1.-st.x*st.x),trail=max(0.,3.4*st.y*(1.-st.y));
        gl_FragColor=vec4(tone.rgb,tone.a*edge*trail);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const veil=new T.Mesh(this.drops,rain)
    veil.name='Rain streaks'
    this.splashes=quad(0)
    this.landed=new T.InstancedBufferAttribute(new Float32Array(Math.max(1,crowns[2])*4).fill(-99),4)
    this.landed.setUsage(T.DynamicDrawUsage)
    this.splashes.setAttribute('landed',this.landed)
    const crown=new T.ShaderMaterial({...rainBlend,side:T.DoubleSide,uniforms:this.uniforms,vertexShader:`
      attribute vec4 landed;
      uniform vec3 tint;
      uniform float clock,body;
      varying vec2 st;
      varying float age;
      varying vec4 tone;
      ${lampLight}
      void main(){
        age=(clock-landed.w)/${life.toFixed(2)};
        vec4 eye=viewMatrix*vec4(landed.xyz,1.);
        float reach=length(eye.xyz);
        st=vec2(position.x,position.y);
        float size=.022+.026*fract(landed.x*7.31+landed.z*3.17);
        // Upright cards read as crowns from eye height and from the chase camera.
        eye.xyz+=vec3(position.x*size*1.25,0.,0.)+mat3(viewMatrix)*vec3(0.,position.y*size*1.5,0.);
        vec3 lit=nearLight(landed.xyz);
        tone=vec4(tint+lit,(1.-smoothstep(9.,14.,reach))*clamp(body*1.15+max(lit.r,lit.b)*.6,0.,.8));
        gl_Position=age>=0.&&age<1.?projectionMatrix*eye:vec4(2.,2.,2.,1.);
      }`,fragmentShader:`
      varying vec2 st;
      varying float age;
      varying vec4 tone;
      void main(){
        // Seven droplets on ballistic arcs around a short central column.
        float light=0.;
        for(int i=0;i<7;i++){
          float a=(float(i)-3.)/3.;
          vec2 at=vec2(a*age*.95,(1.9-abs(a)*.7)*age-1.75*age*age);
          light=max(light,1.-smoothstep(.02,.15,length((st-at)*vec2(1.,.9))));
        }
        light=max(light,.7*(1.-smoothstep(.0,.16,abs(st.x)))*(1.-smoothstep(.1,.5-.4*age,st.y))*(1.-age));
        // The low skirt of spray joins the arcs into one soft crown.
        light=max(light,.45*(1.-smoothstep(.2+.7*age,.35+.75*age,abs(st.x)))*(1.-smoothstep(.0,.42,st.y))*(1.-age));
        gl_FragColor=vec4(tone.rgb,tone.a*light*(1.-age*age));
        if(gl_FragColor.a<.004)discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const spray=new T.Mesh(this.splashes,crown)
    spray.name='Rain splashes'
    // Both follow the camera; their buffers hold no usable bounds.
    for(const mesh of [veil,spray]){mesh.frustumCulled=false;mesh.renderOrder=3;this.group.add(mesh)}
  }
  // `ground` returns the floor height, or undefined where a splash must not
  // appear (inside walls, under roofs). `shell` keeps the drops out of a vehicle cabin.
  frame(eye:T.Vector3,clock:number,dt:number,quality:number,storm:number,tint:T.Color,body:number,
    lamps:readonly T.PointLight[],sheltered:boolean,fov:number,shell:Shell|undefined,ground:(x:number,z:number)=>number|undefined){
    const amount=sheltered?0:rainfall.value
    this.group.visible=amount>.01
    // A jump across the city must not smear the drops.
    this.travel.subVectors(eye,this.last)
    this.last.copy(eye)
    if(!(this.travel.lengthSq()<9)||dt<=0)this.travel.set(0,0,0)
    if(!this.group.visible)return
    const u=this.uniforms
    this.velocity.lerpVectors(fall,stormFall,storm)
    if(dt>0)this.speed.lerp(this.travel.divideScalar(dt).clampLength(0,38),1-Math.exp(-dt*9))
    // Integrated, so a change of wind bends the rain instead of jumping it.
    // Computed here in double precision: world metres times seconds would
    // lose the fraction in the shader.
    this.offset.addScaledVector(this.velocity,dt)
    for(const k of ['x','y','z'] as const){
      this.offset[k]%=box[k]
      u.shift.value[k]=((this.offset[k]-eye[k])%box[k]+box[k])%box[k]
    }
    // What a 1/38 s exposure would smear, seen from the moving camera.
    u.streak.value.copy(this.velocity).addScaledVector(this.speed,-.55).multiplyScalar(.026)
    u.pixel.value=2*Math.tan(fov*Math.PI/360)/Math.max(320,globalThis.innerHeight||720)
    u.tint.value.copy(tint);u.body.value=body;u.clock.value=clock
    for(let i=0;i<4;i++){
      const lamp=lamps[i]
      u.lampAt.value[i].copy(lamp.position)
      u.lampPower.value[i]=Math.min(1.1,lamp.intensity/80)
    }
    u.beamAt.value.copy(headBeam.origin.value)
    u.beam.value=Math.min(1.4,headBeam.power.value)
    if(shell){
      u.shell.value.set(Math.cos(shell.yaw),Math.sin(shell.yaw),shell.half,shell.length)
      u.shellAt.value.set(shell.x-eye.x,shell.y-eye.y,shell.z-eye.z)
    }else u.shell.value.set(1,0,0,0)
    this.drops.instanceCount=Math.round(streaks[quality]*Math.min(1,amount/1.7+.12*Math.min(1,amount)))
    const count=crowns[quality]
    this.splashes.instanceCount=count
    this.owed=Math.min(count,this.owed+dt/life*count*Math.min(1,amount*.62))
    let first=-1,wrote=0
    for(;this.owed>=1;this.owed--){
      const a=this.random()*Math.PI*2,r=1.2+11.5*Math.sqrt(this.random())
      const x=eye.x+Math.cos(a)*r,z=eye.z+Math.sin(a)*r,y=ground(x,z)
      if(y===undefined||Math.abs(y-eye.y)>16)continue
      const i=this.cursor%count
      this.landed.setXYZW(i,x,y+.012,z,clock-this.random()*dt)
      this.cursor=(i+1)%count
      if(first<0)first=i
      wrote++
    }
    if(wrote){
      // Upload only the new landings, split where the ring wraps.
      this.landed.clearUpdateRanges()
      const head=Math.min(wrote,count-first)
      this.landed.addUpdateRange(first*4,head*4)
      if(wrote>head)this.landed.addUpdateRange(0,(wrote-head)*4)
      this.landed.needsUpdate=true
    }
  }
}
