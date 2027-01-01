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
// A third fewer than on the first winter day: a MacBook Air ran hot (#640), and
// the eye reads the fall from the near flakes, not from their number.
const flakes=device.mobile?[2400,5200,7600]:[4000,9500,13500]

export class Snowfall{
  group=new T.Group()
  private uniforms={
    snowRule,snowRooms,
    shift:{value:new T.Vector3()},spread:{value:new T.Vector3()},box:{value:box},streak:{value:new T.Vector3()},height:{value:720},
    tint:{value:new T.Color()},body:{value:.8},clock:{value:0},storm:{value:0},
    shell:{value:new T.Vector4(1,0,0,0)},shellAt:{value:new T.Vector3()},
    lampAt:{value:Array.from({length:4},()=>new T.Vector3())},lampPower:{value:[0,0,0,0]},
    beamAt:{value:new T.Vector3()},beamDir:headBeam.aim,beam:{value:0}
  }
  private flakes=new T.BufferGeometry()
  private speed=new T.Vector3()
  private velocity=new T.Vector3()
  private travel=new T.Vector3()
  private last=new T.Vector3(NaN)
  private offset=new T.Vector3()
  constructor(random:()=>number=Math.random){
    const g=this.flakes
    const seeds=new Float32Array(flakes[2]*4)
    for(let i=0;i<seeds.length;i++)seeds[i]=random()
    const data=new T.InterleavedBuffer(seeds,4)
    g.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
    g.setAttribute('flakeSeed',new T.InterleavedBufferAttribute(data,1,3))
    g.setDrawRange(0,0)
    const material=new T.ShaderMaterial({...rainBlend,uniforms:this.uniforms,vertexShader:`
      attribute float flakeSeed;
      uniform vec3 shift,spread,box,streak,tint,shellAt;
      uniform vec4 shell;
      uniform float height,body,clock,storm;
      varying vec4 axis;
      varying vec4 tone;
      ${lampLight}
      ${snowShelter}
      void main(){
        // Reject the entire sprite before the shelter and lighting loops.
        gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=1.;
        float wide=flakeSeed<.34?${deep}.:1.;
        vec3 room=vec3(box.x*wide,box.y*mix(1.,1.7,step(1.5,wide)),box.z*wide);
        // Three fall rates share the same integrated wind, even as it changes.
        float band=floor(fract(flakeSeed*17.)*3.)-1.;
        vec3 p=mod(position*room+shift+spread*band,room)-.5*room;
        p.y+=1.6*wide;
        // No two flakes rock alike on the way down.
        float a=clock*(.7+fract(flakeSeed*37.)*1.1)+position.x*41.;
        p.xz+=vec2(sin(a),cos(a*.83+position.z*19.))*(.24+.2*storm);
        // Flutter changes the descent without losing the world-space wrap.
        float flutter=sin(a*1.37+position.y*31.);
        // Neighbouring flakes turn in the same eddy. Anchor the phase
        // to the street so a turn of the camera never steers the wind.
        float eddy=sin(dot(cameraPosition.xz+p.xz,vec2(.39,.62))+clock*.85);
        p.xz+=vec2(.32,.51)*eddy*(.36+storm);
        p.y+=.19*flutter+eddy*(.07+.21*storm);
        vec3 eye=mat3(viewMatrix)*p;
        if(eye.z>=0.)return;
        vec4 clip=projectionMatrix*vec4(eye,1.);
        if(any(greaterThan(abs(clip.xy),vec2(clip.w))))return;
        float reach=length(p);
        float fade=smoothstep(.35,1.1,reach)*(1.-smoothstep(.36,.5,length(p.xz)/room.x));
        if(fade<=0.)return;
        // Loose clumps of a centimetre among single crystals.
        float size=mix(.0052,.0165,pow(fract(flakeSeed*91.7),2.));
        // Tumbling clumps show a changing profile. Keep distant crystals soft.
        size*=.91+.13*flutter;
        float pixel=2.*clip.w/(height*abs(projectionMatrix[1][1]));
        float focus=smoothstep(.4,1.9,reach);
        float shown=max(size*mix(1.8,1.,focus),pixel*.76);
        fade*=mix(.48,1.,focus)*(.87+.13*eddy);
        vec3 inside=p-shellAt;
        vec2 local=abs(vec2(inside.x*shell.x+inside.z*shell.y,inside.z*shell.x-inside.x*shell.y));
        if(local.x<shell.z&&local.y<shell.w&&abs(inside.y)<3.6)return;
        if(underRoof(cameraPosition+p))return;
        vec3 lit=nearLight(cameraPosition+p);
        float glow=max(lit.r,lit.b);
        tone=vec4(tint+lit*1.48,fade*min(1.,1.5*size/shown+.16)*clamp(body+glow*.4,0.,1.));
        vec3 run=mat3(viewMatrix)*streak;
        // The shutter smears it along its way past the camera.
        run+=mat3(viewMatrix)*vec3(cos(a),0.,-.83*sin(a*.83+position.z*19.))*.005;
        float along=min(length(run.xy),shown*mix(2.6,5.,storm));
        tone.a*=mix(.76,1.,position.y)*(1.-.36*smoothstep(10.,26.,reach));
        // Rotate an ellipse inside one point. Its major axis follows
        // projected motion, while its width stays at least a pixel.
        vec2 dir=along>1e-5?normalize(run.xy):vec2(0.,1.);
        // Keep a fractional diameter inside an integer raster footprint.
        // Otherwise small flakes blink between one and two pixels.
        float diameter=min(48.,(2.*shown+along)/pixel);
        gl_PointSize=ceil(diameter);
        axis=vec4(dir,1.+.5*along/shown,gl_PointSize/diameter);
        gl_Position=clip;
      }`,fragmentShader:`
      varying vec4 axis;
      varying vec4 tone;
      void main(){
        vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.)*axis.w;
        vec2 st=vec2(dot(q,axis.xy),dot(q,vec2(-axis.y,axis.x))*axis.z);
        float edge=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(tone.rgb,tone.a*smoothstep(0.,.88,edge));
        if(gl_FragColor.a<.01)discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const veil=new T.Points(g,material),viewport=new T.Vector4()
    // Adaptive resolution and the phone render target can differ from CSS pixels.
    veil.onBeforeRender=renderer=>{this.uniforms.height.value=renderer.getCurrentViewport(viewport).w}
    veil.name='Falling snow'
    // It follows the camera; its buffer holds no usable bounds.
    veil.frustumCulled=false;veil.renderOrder=3
    this.group.add(veil)
  }
  // The same call as Rain.frame, so light.ts drives either.
  frame(eye:T.Vector3,clock:number,dt:number,quality:number,storm:number,tint:T.Color,body:number,
    lamps:readonly T.PointLight[],sheltered:boolean,_fov:number,shell:Shell|undefined,_floor?:unknown,falling=snowfall.value){
    const amount=sheltered?0:falling
    this.group.visible=amount>.01
    this.travel.subVectors(eye,this.last)
    this.last.copy(eye)
    if(!(this.travel.lengthSq()<9)||dt<=0)this.travel.set(0,0,0)
    if(!this.group.visible)return
    const u=this.uniforms
    this.velocity.lerpVectors(fall,stormFall,storm)
    // A shared gust carries whole groups; flutter stays local to each flake.
    const gust=(.32+storm*1.2)*Math.sin(clock*.83)*Math.cos(clock*.37)
    this.velocity.x+=gust
    this.velocity.z+=.65*gust
    if(dt>0)this.speed.lerp(this.travel.divideScalar(dt).clampLength(0,38),1-Math.exp(-dt*9))
    this.offset.addScaledVector(this.velocity,dt)
    // Taller far volume: 1.7 of the near one, so 17 box heights hold both.
    for(const k of ['x','y','z'] as const){
      const span=box[k]*(k==='y'?17:deep)
      // Wrap after five common periods so the ±20% bands also meet.
      this.offset[k]%=5*span
      u.spread.value[k]=this.offset[k]*.2
      u.shift.value[k]=((this.offset[k]-eye[k])%span+span)%span
    }
    u.streak.value.copy(this.velocity).addScaledVector(this.speed,-.6).multiplyScalar(.014)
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
    // Use a prefix of the same seeds during frame-budget pressure. Wind
    // keeps advancing, so restoring detail never resets the storm.
    const count=snowRule.value[3]?flakes[0]:flakes[quality]
    this.flakes.setDrawRange(0,Math.round(count*Math.min(1,amount*.85)))
  }
}
