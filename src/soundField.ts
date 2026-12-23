import {cityClipsAsync} from './streetClips.ts'
import {birdRate,firstSparrow} from './localBirds.ts'
// Procedural sound field: a fixed pool of continuous seats and short shots,
// each heard through a two-ear model, mixed in an AudioWorklet so the main
// thread only posts source descriptions at its own HUD rate.

export const seats=24
export const shots=40
// Seat layout, one Float32Array row per seat. Positions are world metres
// with velocity for extrapolation, or head-locked azimuth and distance.
export const seat={id:0,x:1,z:2,vx:3,vz:4,mode:5,level:6,colour:7,filter:8,freq:9,q:10,
  tone:11,toneLevel:12,crackle:13,pulse:14,trill:15,harmonics:16,noise:17,clip:18,playback:19,motor:20,shadow:21} as const
export const seatStride=22
// Shot layout: kind 1 is a gliding tone, kind 2 a gliding noise band,
// kind 3 an overhead recording, kind 4 a street-level recording.
export const shot={kind:0,delay:1,x:2,z:3,mode:4,level:5,f0:6,f1:7,f2:8,bend:9,attack:10,length:11,q:12,street:13,clip:14,speed:15} as const
export const shotStride=16
// World sources move with the listener frame. Head-locked beds stay at an
// angle from the face. Cabin beds skip the window muffle (rain on the roof).
export const mode={world:0,head:1,cabin:2} as const
export const colour={white:0,pink:1,brown:2} as const
export const filter={band:0,low:1,high:2} as const

// AudioWorkletGlobalScope names, absent from the DOM library.
declare class AudioWorkletProcessor{port:MessagePort}
declare function registerProcessor(name:string,processor:unknown):void
declare const currentTime:number
declare const sampleRate:number

// Runs inside AudioWorkletGlobalScope from its own source text. It must not
// reference module bindings, because only Function.toString reaches the
// worklet. Layout arrives through processorOptions instead. Use declare
// and constructor assignments throughout. Safari 15 builds lower field
// initializers to a shared helper outside this function.
export function processor(){
  type Layout={firstSparrow:number;clips:Float32Array[];clipRate:number;seats:number;shots:number;seat:Record<string,number>;seatStride:number;shot:Record<string,number>;shotStride:number}
  const TAU=Math.PI*2,SOUND=343
  // Maximum interaural delay of an adult head, about 0.26 ms.
  const ITD=.00026
  class Ears{
    declare line:Float32Array;declare w:number;declare dl:number
    declare dr:number;declare al:number;declare ar:number
    declare gl:number;declare gr:number;declare lpl:number
    declare lpr:number;declare tdl:number;declare tdr:number
    declare tal:number;declare tar:number;declare tgl:number
    declare tgr:number;declare fresh:boolean
    constructor(){
      this.line=new Float32Array(64);this.w=0;this.dl=0
      this.dr=0;this.al=0;this.ar=0
      this.gl=0;this.gr=0;this.lpl=0
      this.lpr=0;this.tdl=0;this.tdr=0
      this.tal=0;this.tar=0;this.tgl=0
      this.tgr=0;this.fresh=true
    }
    // Angle is clockwise from the face (right is +pi/2), distance in metres.
    aim(angle:number,d:number,level:number,muffle:number,rate:number,shadow=0){
      const r=Math.sin(angle),f=Math.cos(angle),rear=Math.max(0,-f)
      const near=Math.max(d,.5)
      const gain=level*Math.min(1,3/near)*(1-.2*rear)*(1-.32*muffle)*(1-.62*shadow)
      const air=Math.min(20000/(1+near/70),muffle>0?20000-15800*muffle:20000)
      const bright=1-.45*rear
      const cut=(side:number)=>{
        const shade=Math.max(0,side)
        const fc=Math.min(19000/(1+16*shadow),air,18000*(1-.8*shade)*bright)
        return 1-Math.exp(-TAU*fc/rate)
      }
      this.tdl=1+ITD*rate*Math.max(0,r);this.tdr=1+ITD*rate*Math.max(0,-r)
      this.tal=cut(r);this.tar=cut(-r)
      this.tgl=gain*(1-.42*Math.max(0,r))*(1+.12*Math.max(0,-r))
      this.tgr=gain*(1-.42*Math.max(0,-r))*(1+.12*Math.max(0,r))
      if(this.fresh){
        this.fresh=false
        this.dl=this.tdl;this.dr=this.tdr;this.al=this.tal;this.ar=this.tar
      }
    }
    reset(){this.line.fill(0);this.lpl=this.lpr=0;this.gl=this.gr=0;this.fresh=true}
    // Ramps gains and delays across the block so motion never clicks.
    run(input:Float32Array,left:Float32Array,right:Float32Array,n:number){
      const glide=.25
      const gl0=this.gl,gr0=this.gr,dl0=this.dl,dr0=this.dr
      this.gl+=(this.tgl-this.gl)*glide;this.gr+=(this.tgr-this.gr)*glide
      this.dl+=(this.tdl-this.dl)*glide;this.dr+=(this.tdr-this.dr)*glide
      this.al+=(this.tal-this.al)*glide;this.ar+=(this.tar-this.ar)*glide
      const line=this.line,al=this.al,ar=this.ar
      let w=this.w,lpl=this.lpl,lpr=this.lpr
      for(let i=0;i<n;i++){
        line[w]=input[i]
        const k=i/n
        const dl=dl0+(this.dl-dl0)*k,dr=dr0+(this.dr-dr0)*k
        lpl+=(tap(line,w,dl)-lpl)*al
        lpr+=(tap(line,w,dr)-lpr)*ar
        left[i]+=lpl*(gl0+(this.gl-gl0)*k)
        right[i]+=lpr*(gr0+(this.gr-gr0)*k)
        w=(w+1)&63
      }
      this.w=w;this.lpl=lpl;this.lpr=lpr
    }
  }
  function tap(line:Float32Array,w:number,delay:number){
    const p=w-delay+64,i=Math.floor(p),f=p-i
    return line[i&63]*(1-f)+line[(i+1)&63]*f
  }
  let seed=22222
  function white(){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/2147483648-1
  }
  // Topology-preserving state variable filter; band output is unity at peak.
  class Filter{
    declare a:number;declare b:number;declare g1:number
    declare g2:number;declare g3:number;declare k:number
    constructor(){
      this.a=0;this.b=0;this.g1=0
      this.g2=0;this.g3=0;this.k=1
    }
    set(freq:number,q:number,rate:number){
      const g=Math.tan(Math.PI*Math.min(freq,rate*.45)/rate)
      this.k=1/Math.max(q,.05)
      this.g1=1/(1+g*(g+this.k));this.g2=g*this.g1;this.g3=g*this.g2
    }
    // 0 band, 1 low, 2 high
    step(x:number,type:number){
      const v3=x-this.b,v1=this.g1*this.a+this.g2*v3,v2=this.b+this.g2*this.a+this.g3*v3
      this.a=2*v1-this.a;this.b=2*v2-this.b
      return type===0?this.k*v1:type===1?v2:x-this.k*v1-v2
    }
    reset(){this.a=this.b=0}
  }
  function sample(clip:Float32Array,pos:number){
    const i=Math.floor(pos)
    return clip[i]+(pos-i)*(clip[i+1]-clip[i])
  }
  class Seat{
    declare pos:number;declare next:number;declare playback:number
    declare low:number;declare motor:number
    declare ears:Ears;declare filter:Filter;declare id:number
    declare level:number;declare freq:number;declare tone:number
    declare p0:number;declare p1:number;declare p2:number
    declare brown:number;declare crack:number;declare phase:number
    declare until:number;declare open:number
    declare gate:number;declare clock:number;declare buffer:Float32Array
    constructor(){
      this.ears=new Ears();this.filter=new Filter();this.id=0
      this.pos=this.next=this.playback=this.low=this.motor=0
      this.level=0;this.freq=0;this.tone=0
      this.p0=0;this.p1=0;this.p2=0
      this.brown=0;this.crack=0;this.phase=0
      this.until=0;this.open=0
      this.gate=0;this.clock=0;this.buffer=new Float32Array(128)
    }
  }
  class Shot{
    declare ears:Ears;declare filter:Filter;declare buffer:Float32Array
    declare row:Float32Array;declare start:number;declare phase:number
    declare live:boolean;declare shadow:number
    constructor(){
      this.ears=new Ears();this.filter=new Filter();this.buffer=new Float32Array(128)
      this.row=new Float32Array(16);this.start=0;this.phase=0
      this.live=false;this.shadow=0
    }
  }
  class Field extends AudioWorkletProcessor{
    declare layout:Layout;declare rows:Float32Array;declare posted:number
    declare seats:Seat[];declare shots:Shot[];declare pose:number[]
    constructor(options:{processorOptions:Layout}){
      super()
      this.posted=0;this.pose=[0,0,0,1,0]
      const layout=this.layout=options.processorOptions
      this.rows=new Float32Array(layout.seats*layout.seatStride)
      this.seats=Array.from({length:layout.seats},()=>new Seat())
      this.shots=Array.from({length:layout.shots},()=>new Shot())
      this.port.onmessage=({data})=>{
        if(data.pose)this.pose=data.pose
        if(data.seats){this.rows=data.seats;this.posted=currentTime}
        if(data.shots)this.fire(data.shots,data.shadows)
      }
    }
    fire(rows:Float32Array,shadows?:Float32Array){
      const {shot:s,shotStride:stride}=this.layout
      for(let o=0;o+stride<=rows.length;o+=stride){
        // Reuse a finished voice, else the oldest one.
        let slot=this.shots.find(v=>!v.live)
        slot??=this.shots.reduce((a,b)=>a.start<b.start?a:b)
        slot.shadow=shadows?.[o/stride]??0
        slot.row.set(rows.subarray(o,o+stride))
        slot.start=currentTime+rows[o+s.delay]
        slot.phase=0;slot.live=true
        slot.ears.reset();slot.filter.reset()
      }
    }
    // Angle and distance of a world or head-locked point as heard now.
    place(x:number,z:number,head:boolean){
      if(head)return [x,z]
      const [lx,lz,yaw]=this.pose
      const dx=x-lx,dz=z-lz
      const f=dx*Math.sin(yaw)-dz*Math.cos(yaw),r=dx*Math.cos(yaw)+dz*Math.sin(yaw)
      return [Math.atan2(r,f),Math.hypot(dx,dz)]
    }
    process(_:Float32Array[][],outputs:Float32Array[][]){
      const [left,right]=outputs[0]
      if(!left)return true
      const n=left.length,rate=sampleRate
      left.fill(0);right?.fill(0)
      const r=right??left
      const {seat:f,seatStride:stride,shot:s}=this.layout
      const rows=this.rows,[lx,lz,,street,cabin]=this.pose
      const ahead=Math.min(.5,currentTime-this.posted)
      for(let i=0;i<this.seats.length;i++){
        const v=this.seats[i],o=i*stride
        const id=rows[o+f.id],target=id?rows[o+f.level]:0
        if(id!==v.id){
          // The main thread silences a seat for one post before handing it
          // to another source. The new one fades in from its own place.
          v.until=v.open=v.clock=v.gate=0
          v.playback=v.low=v.motor=0
          v.id=id;v.level=0;v.ears.reset();v.filter.reset();v.freq=rows[o+f.freq];v.tone=rows[o+f.tone]
        }
        if(!v.id||(target<1e-5&&v.level<1e-5))continue
        this.voice(v,o,target,n,rate,street,cabin,ahead,lx,lz,left,r)
      }
      for(const v of this.shots){
        if(!v.live)continue
        const row=v.row,length=row[s.length]
        const age=currentTime-v.start
        if(age>length){v.live=false;continue}
        if(age+n/rate<0)continue
        const head=row[s.mode]!==0
        const [angle,d]=this.place(row[s.x],row[s.z],head)
        if(row[s.kind]===3||row[s.kind]===4){
          const clip=this.layout.clips[row[s.clip]],speed=row[s.speed]*this.layout.clipRate
          const out=v.buffer
          for(let k=0;k<n;k++){
            const pos=(age+k/rate)*speed,j=Math.floor(pos)
            out[k]=j<0||j+1>=clip.length?0:clip[j]+(pos-j)*(clip[j+1]-clip[j])
          }
          // Calls from overhead never come as close as a street-level horn.
          // Chirps carry across an open square from the surrounding trees.
          const range=row[s.kind]===4?d:row[s.clip]>=this.layout.firstSparrow?Math.hypot(d*.55,9):Math.hypot(d,10)
          v.ears.aim(angle,range,row[s.level]*street,cabin,rate,v.shadow)
          v.ears.run(out,left,r,n)
          continue
        }
        const mute=row[s.street]?street:1
        v.ears.aim(angle,d,row[s.level]*mute,head?0:cabin,rate,v.shadow)
        const out=v.buffer,attack=Math.max(row[s.attack],.001),bend=Math.max(row[s.bend],.001)
        const decay=Math.max(length-attack,.001)
        const mid=Math.max(age+n/rate*.5,0)
        const fq=mid<bend?row[s.f0]*Math.pow(row[s.f1]/row[s.f0],mid/bend)
          :row[s.f1]*Math.pow(row[s.f2]/row[s.f1],Math.min(1,(mid-bend)/Math.max(length-bend,.001)))
        if(row[s.kind]===2)v.filter.set(fq,row[s.q],rate)
        const rich=row[s.q]
        for(let k=0;k<n;k++){
          const t=age+k/rate
          if(t<0){out[k]=0;continue}
          const env=t<attack?t/attack:Math.exp(-6.9*(t-attack)/decay)
          if(row[s.kind]===1){
            v.phase+=TAU*fq/rate
            const p=v.phase
            out[k]=env*(Math.sin(p)+rich*(.5*Math.sin(2*p)+.33*Math.sin(3*p)+.25*Math.sin(4*p)))
          }else out[k]=env*v.filter.step(white(),0)
        }
        v.ears.run(out,left,r,n)
      }
      // Soft knee keeps a crowd of nearby sources from clipping hard.
      for(let k=0;k<n;k++){
        left[k]=Math.tanh(left[k])
        if(right)right[k]=Math.tanh(right[k])
      }
      return true
    }
    voice(v:Seat,o:number,target:number,n:number,rate:number,street:number,cabin:number,ahead:number,lx:number,lz:number,left:Float32Array,right:Float32Array){
      const f=this.layout.seat,rows=this.rows
      const m=rows[o+f.mode]
      let angle:number,d:number,doppler=1,away=0
      if(m===0){
        const x=rows[o+f.x]+rows[o+f.vx]*ahead,z=rows[o+f.z]+rows[o+f.vz]*ahead
        ;[angle,d]=this.place(x,z,false)
        // Project both velocities onto the sight line. A passenger moving
        // with a bus hears its unshifted motor even when looking sideways.
        const dx=(x-lx)/Math.max(d,1),dz=(z-lz)/Math.max(d,1)
        const radial=dx*rows[o+f.vx]+dz*rows[o+f.vz]
        const observer=dx*(this.pose[5]??0)+dz*(this.pose[6]??0)
        doppler=(SOUND+Math.max(-60,Math.min(60,observer)))/(SOUND+Math.max(-60,Math.min(60,radial)))
        away=Math.min(1,Math.max(0,(radial-observer)/12))
      }else{angle=rows[o+f.x];d=rows[o+f.z]}
      const glide=.2
      v.level+=(target-v.level)*glide
      v.freq+=(rows[o+f.freq]*doppler-v.freq)*glide
      v.tone+=(rows[o+f.tone]*doppler-v.tone)*glide
      v.ears.aim(angle,d,v.level*(m===2?1:street),m===2?0:cabin,rate,rows[o+f.shadow])
      v.filter.set(v.freq,rows[o+f.q],rate)
      const out=v.buffer,type=rows[o+f.filter],tint=rows[o+f.colour]
      const noise=rows[o+f.noise],toneLevel=rows[o+f.toneLevel],harm=rows[o+f.harmonics]
      const crackle=rows[o+f.crackle]/rate,pulse=rows[o+f.pulse],trill=rows[o+f.trill]
      const step=TAU*v.tone/rate
      for(let k=0;k<n;k++){
        let x=white()
        if(tint===1){
          v.p0=.99765*v.p0+x*.099046;v.p1=.963*v.p1+x*.2965164;v.p2=.57*v.p2+x*1.0526913
          x=(v.p0+v.p1+v.p2+x*.1848)*.22
        }else if(tint===2){v.brown=(v.brown+.02*x)/1.02;x=v.brown*3.5}
        if(crackle>0){
          if(Math.random()<crackle)v.crack+=white()*.9
          v.crack*=.9;x=x*.35+v.crack
        }
        let y=noise?v.filter.step(x,type)*noise:0
        if(toneLevel){
          v.phase+=step
          if(v.phase>TAU*64)v.phase-=TAU*64
          const p=v.phase
          y+=toneLevel*(Math.sin(p)+harm*(.5*Math.sin(2*p)+.33*Math.sin(3*p)+.25*Math.sin(4*p)))
        }
        if(pulse){
          v.clock+=1/rate
          // Keep the trill inside a cricket call steady. Vary the rests
          // between calls and the pauses in muffled television speech.
          if(v.clock>=v.until){
            v.open=1-v.open
            const span=v.open?.42:.58
            const pause=!v.open&&white()>.7?(trill?1.5:3):0
            v.until=v.clock+(span*(1+white()*(trill?.18:.4))+pause)/pulse
          }
          v.gate+=(v.open-v.gate)*.004
          let a=v.gate
          if(trill){const t=.5+.5*Math.sin(TAU*trill*v.clock);a*=t*t}
          y*=a
        }
        out[k]=y
      }
      if(rows[o+f.clip]){
        const clip=this.layout.clips[rows[o+f.clip]],end=clip.length-1
        const speed=rows[o+f.playback]*doppler
        if(!v.playback){
          v.pos=(1+white())*.4*end
          v.next=(1+white())*.2*end
          v.playback=speed
        }
        v.playback+=(speed-v.playback)*(1-Math.exp(-n/(rate*.045)))
        const advance=v.playback*this.layout.clipRate/rate,blend=.36*this.layout.clipRate
        const cutoff=8500/(1+d/18+away*.85),alpha=1-Math.exp(-TAU*cutoff/rate)
        const gain=(rows[o+f.motor]-v.motor)*glide/n
        for(let k=0;k<n;k++){
          let y=sample(clip,v.pos)
          // Crossfade to a different section each time. Carry fractional
          // phase through the splice, including during speed changes.
          const overlap=v.pos-end+blend
          if(overlap>0){
            const t=overlap/blend
            y=y*Math.sqrt(1-t)+sample(clip,v.next+overlap)*Math.sqrt(t)
          }
          v.pos+=advance
          if(v.pos>=end){
            v.pos=v.next+blend+(v.pos-end)
            v.next=(1+white())*.2*end
          }
          v.motor+=gain
          v.low+=alpha*(y*v.motor+out[k]-v.low)
          out[k]=v.low
        }
      }
      v.ears.run(out,left,right,n)
    }
  }
  registerProcessor('zp-sound-field',Field)
}

export type Field={node:AudioWorkletNode;post(rows:Float32Array):void;fire(rows:Float32Array,shadows?:Float32Array):void;pose(p:readonly number[]):void}

// The game ships as one offline file, so the worklet module is built from
// the processor's own source rather than a separate asset. A Blob URL fails
// under file:// (its origin is opaque), so the data: URL covers that case.
export async function soundField(audio:AudioContext):Promise<Field>{
  const source='('+processor.toString()+')()'
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  try{await audio.audioWorklet.addModule(url)}
  catch{await audio.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))}
  finally{URL.revokeObjectURL(url)}
  const clips=await cityClipsAsync()
  const node=new AudioWorkletNode(audio,'zp-sound-field',{numberOfInputs:0,outputChannelCount:[2],
    processorOptions:{firstSparrow,clips,clipRate:birdRate,seats,shots,seat,seatStride,shot,shotStride}})
  return {
    node,
    post(rows){node.port.postMessage({seats:rows})},
    fire(rows,shadows){if(rows.length)node.port.postMessage({shots:rows,shadows})},
    pose(p){node.port.postMessage({pose:p})}
  }
}
