import * as T from 'three'
import {device} from './deviceProfile.ts'
import {headBeam} from './lampGlow.ts'
import {lampLight,rainBlend,type Shell} from './rain.ts'
import {snowRooms,snowShelter} from './snowShelter.ts'
import {snowRule} from './snowCover.ts'
import {snowfall} from './wetness.ts'

// Heavy snow in still frost. Like rain.ts, one static buffer wraps around the
// camera and only uniforms change. A third of the flakes fill a volume three
// times as wide, so the fall has a depth to it and does not end like a curtain.
const box=new T.Vector3(17,13,17)
const deep=3
// Metres per second. Large flakes float down; a blizzard drives them sideways.
const fall=new T.Vector3(-.55,-1.55,.35)
const stormFall=new T.Vector3(-7.4,-2.9,4.3)
const flakes=device.mobile?[2400,5200,7600]:[5000,13500,20000]

export class Snowfall{
  group=new T.Group()
  private uniforms={
    snowRule,snowRooms,
    shift:{value:new T.Vector3()},box:{value:box},streak:{value:new T.Vector3()},pixel:{value:.0015},
    tint:{value:new T.Color()},body:{value:.8},clock:{value:0},storm:{value:0},
    shell:{value:new T.Vector4(1,0,0,0)},shellAt:{value:new T.Vector3()},
    lampAt:{value:Array.from({length:4},()=>new T.Vector3())},lampPower:{value:[0,0,0,0]},
    beamAt:{value:new T.Vector3()},beamDir:headBeam.aim,beam:{value:0}
  }
  private flakes=new T.InstancedBufferGeometry()
  private speed=new T.Vector3()
  private velocity=new T.Vector3()
  private travel=new T.Vector3()
  private last=new T.Vector3(NaN)
  private offset=new T.Vector3()
  constructor(random:()=>number=Math.random){
    const g=this.flakes
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    const seeds=new Float32Array(flakes[2]*4)
    for(let i=0;i<seeds.length;i++)seeds[i]=random()
    g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
    g.instanceCount=0
    const material=new T.ShaderMaterial({...rainBlend,side:T.DoubleSide,uniforms:this.uniforms,vertexShader:`
      attribute vec4 seed;
      uniform vec3 shift,box,streak,tint,shellAt;
      uniform vec4 shell;
      uniform float pixel,body,clock,storm;
      varying vec2 st;
      varying vec4 tone;
      ${lampLight}
      ${snowShelter}
      void main(){
        float wide=seed.w<.34?${deep}.:1.;
        vec3 room=vec3(box.x*wide,box.y*mix(1.,1.7,step(1.5,wide)),box.z*wide);
        vec3 p=mod(seed.xyz*room+shift,room)-.5*room;
        p.y+=1.6*wide;
        // No two flakes rock alike on the way down.
        float a=clock*(.7+fract(seed.w*37.)*1.1)+seed.x*41.;
        p.xz+=vec2(sin(a),cos(a*.83+seed.z*19.))*(.24+.2*storm);
        // Flutter changes the descent without losing the world-space wrap.
        float flutter=sin(a*1.37+seed.y*31.);
        p.y+=.19*flutter;
        float reach=length(p);
        // Loose clumps of a centimetre among single crystals.
        float size=mix(.0052,.0165,pow(fract(seed.w*91.7),2.));
        // Tumbling clumps show a changing profile. Keep distant crystals soft.
        size*=.91+.13*flutter;
        float shown=max(size,pixel*reach*.76);
        float fade=smoothstep(.35,1.1,reach)*(1.-smoothstep(.36,.5,length(p.xz)/room.x));
        vec3 inside=p-shellAt;
        vec2 local=abs(vec2(inside.x*shell.x+inside.z*shell.y,inside.z*shell.x-inside.x*shell.y));
        if(local.x<shell.z&&local.y<shell.w&&abs(inside.y)<3.6)fade=0.;
        if(underRoof(cameraPosition+p))fade=0.;
        vec3 lit=nearLight(cameraPosition+p);
        float glow=max(lit.r,lit.b);
        tone=vec4(tint+lit*1.15,fade*min(1.,1.5*size/shown+.16)*clamp(body+glow*.4,0.,1.));
        vec3 eye=mat3(viewMatrix)*p,run=mat3(viewMatrix)*streak;
        // The shutter smears it along its way past the camera.
        run+=mat3(viewMatrix)*vec3(cos(a),0.,-.83*sin(a*.83+seed.z*19.))*.005;
        float along=min(length(run.xy),shown*mix(2.6,5.,storm));
        tone.a*=mix(.76,1.,seed.y)*(1.-.36*smoothstep(10.,26.,reach));
        vec2 dir=along>1e-5?normalize(run.xy):vec2(0.,1.),side=vec2(-dir.y,dir.x);
        st=position.xy;
        eye.xy+=side*position.x*shown+dir*position.y*(shown+.5*along);
        gl_Position=fade>0.?projectionMatrix*vec4(eye,1.):vec4(2.,2.,2.,1.);
      }`,fragmentShader:`
      varying vec2 st;
      varying vec4 tone;
      void main(){
        float edge=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(tone.rgb,tone.a*smoothstep(0.,.88,edge));
        if(gl_FragColor.a<.01)discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const veil=new T.Mesh(g,material)
    veil.name='Falling snow'
    // It follows the camera; its buffer holds no usable bounds.
    veil.frustumCulled=false;veil.renderOrder=3
    this.group.add(veil)
  }
  // The same call as Rain.frame, so light.ts drives either.
  frame(eye:T.Vector3,clock:number,dt:number,quality:number,storm:number,tint:T.Color,body:number,
    lamps:readonly T.PointLight[],sheltered:boolean,fov:number,shell:Shell|undefined){
    const amount=sheltered?0:snowfall.value
    this.group.visible=amount>.01
    this.travel.subVectors(eye,this.last)
    this.last.copy(eye)
    if(!(this.travel.lengthSq()<9)||dt<=0)this.travel.set(0,0,0)
    if(!this.group.visible)return
    const u=this.uniforms
    this.velocity.lerpVectors(fall,stormFall,storm)
    if(dt>0)this.speed.lerp(this.travel.divideScalar(dt).clampLength(0,38),1-Math.exp(-dt*9))
    this.offset.addScaledVector(this.velocity,dt)
    // Taller far volume: 1.7 of the near one, so 17 box heights hold both.
    for(const k of ['x','y','z'] as const){
      const span=box[k]*(k==='y'?17:deep)
      this.offset[k]%=span
      u.shift.value[k]=((this.offset[k]-eye[k])%span+span)%span
    }
    u.streak.value.copy(this.velocity).addScaledVector(this.speed,-.6).multiplyScalar(.014)
    u.pixel.value=2*Math.tan(fov*Math.PI/360)/Math.max(320,globalThis.innerHeight||720)
    u.tint.value.copy(tint);u.body.value=Math.min(1,.55+body);u.clock.value=clock%6283;u.storm.value=storm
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
    this.flakes.instanceCount=Math.round(flakes[quality]*Math.min(1,amount*.85))
  }
}
