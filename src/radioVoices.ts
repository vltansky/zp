// Instruments of the game's radio, baked into short mono samples when a
// station starts. Playing a note then costs one buffer source and one gain,
// so a phone never runs oscillators or distortion per note.
import {seeded} from './radioScore.ts'

export const sampleRate=32000
const TAU=Math.PI*2,hertz=(midi:number)=>440*2**((midi-69)/12)

// Seconds baked, fade after the written length, mix level, stereo position,
// and the share sent to the room. `every` is the spacing of baked pitches.
type Strip={seconds:number;release:number;gain:number;pan:number;room:number;every:number;pump?:boolean}
const strip=(seconds:number,release:number,gain:number,pan=0,room=.1,every=5,pump=false):Strip=>({seconds,release,gain,pan,room,every,pump})
// Drums are baked once at the pitch below and never transposed, except toms.
const drums=127
export const strips:Record<string,Strip>={
  bandura:strip(2.2,.25,.74,-.12,.22),cymbal:strip(1.7,.2,.42,.34,.24),clean:strip(2.2,.2,.54,-.22,.28),
  reed:strip(.7,.05,.3,-.3,.12),flute:strip(2.8,.12,.31,.1,.34),strings:strip(5.6,.5,.2,.15,.3,6),
  bass:strip(1.9,.08,.42,0,.02),
  chugLeft:strip(.5,.04,.4,-.62,.05),chugRight:strip(.5,.04,.4,.62,.05),
  powerLeft:strip(2.8,.09,.36,-.62,.1),powerRight:strip(2.8,.09,.36,.62,.1),
  lead:strip(2.8,.12,.42,.06,.3),
  pad:strip(5.6,.7,.24,0,.24,6,true),sub:strip(3.4,.12,.38,0,0),epiano:strip(2.8,.35,.36,-.16,.3),
  drop:strip(.9,.15,.38,.24,.36),soft:strip(3,.22,.4,.08,.36),
  super:strip(1.8,.12,.44,0,.24,5,true),organ:strip(.8,.05,.24,-.14,.14,5,true),
  kick:strip(.36,.05,.6,0,0,drums),snare:strip(.3,.05,.52,.04,.14,drums),clap:strip(.32,.05,.46,-.06,.2,drums),
  hat:strip(.07,.02,.24,.28,.03,drums),open:strip(.26,.04,.25,.26,.05,drums),crash:strip(1.9,.2,.3,-.2,.12,drums),
  rim:strip(.1,.03,.3,.12,.26,drums),shaker:strip(.09,.02,.28,-.3,.06,drums),tambourine:strip(.16,.03,.28,.3,.1,drums),
  drum:strip(.7,.1,.42,-.06,.16,12),tom:strip(.6,.1,.38,-.12,.14,12)
}
export const bakedPitch=(voice:string,midi:number)=>{
  const {every}=strips[voice]
  return every===drums?60:Math.round(midi/every)*every
}

// One period of a saw with every partial below the limit, so high notes do
// not alias. Tables are shared by all pitches with the same partial count.
const tables=new Map<number,Float32Array>()
const size=1024
function table(f:number,ceiling=11000){
  const top=Math.max(1,Math.min(48,Math.floor(ceiling/f)))
  let wave=tables.get(top)
  if(!wave){
    wave=new Float32Array(size+1)
    // The sigma factor removes the ripple of a cut-off series.
    for(let n=1;n<=top;n++){
      const g=.64/n*(n===1?1:Math.sin(Math.PI*n/(top+1))/(Math.PI*n/(top+1)))
      for(let i=0;i<=size;i++)wave[i]+=g*Math.sin(TAU*n*i/size)
    }
    tables.set(top,wave)
  }
  return wave
}
// Adds detuned saws. `sway` is vibrato depth in cents after a short delay.
function saws(out:Float32Array,f:number,cents:readonly number[],gain:number,random:()=>number,sway=0,ceiling?:number){
  const wave=table(f*1.02,ceiling)
  for(const detune of cents){
    const step=f*2**(detune/1200)/sampleRate*size
    let p=random()*size
    for(let i=0;i<out.length;i++){
      const k=p|0,frac=p-k
      out[i]+=gain*(wave[k]+(wave[k+1]-wave[k])*frac)
      const t=i/sampleRate
      p+=sway&&t>.18?step*(1+sway*.000578*Math.min(1,(t-.18)*3)*Math.sin(TAU*5.3*t)):step
      if(p>=size)p-=size
    }
  }
}
// Two one-pole stages, cutoff refreshed every 32 samples.
function lowpass(out:Float32Array,cutoff:(t:number)=>number){
  let a=0,b=0,c=0
  for(let i=0;i<out.length;i++){
    if(!(i&31))c=1-Math.exp(-TAU*Math.min(cutoff(i/sampleRate),sampleRate*.45)/sampleRate)
    a+=(out[i]-a)*c;b+=(a-b)*c
    out[i]=b
  }
}
function highpass(out:Float32Array,cutoff:number){
  const c=1-Math.exp(-TAU*cutoff/sampleRate)
  let a=0
  for(let i=0;i<out.length;i++){a+=(out[i]-a)*c;out[i]-=a}
}
function shape(out:Float32Array,envelope:(t:number)=>number){
  for(let i=0;i<out.length;i++)out[i]*=envelope(i/sampleRate)
}
// Plucked string (Karplus and Strong, 1983) with an all-pass stage for the
// fraction of a sample, otherwise high notes are audibly out of tune.
function pluck(out:Float32Array,f:number,gain:number,ring:number,soft:number,at:number,random:()=>number){
  const period=sampleRate/f-soft,whole=Math.floor(period-.2),part=period-whole
  const all=(1-part)/(1+part),loss=10**(-3/(f*ring))
  const line=new Float32Array(whole),raw=new Float32Array(whole)
  let last=0,mean=0
  for(let i=0;i<whole;i++){last+=(random()*2-1-last)*.72;raw[i]=last;mean+=last/whole}
  // Picking near the bridge cancels some partials and gives a nasal string.
  const comb=Math.max(1,Math.round(whole*at))
  for(let i=0;i<whole;i++)line[i]=raw[i]-mean-.8*(raw[(i+whole-comb)%whole]-mean)
  let k=0,before=0,x=0,y=0
  for(let i=0;i<out.length;i++){
    const now=line[k]
    out[i]+=gain*now
    const mixed=loss*((1-soft)*now+soft*before)
    before=now
    y=all*(mixed-y)+x;x=mixed
    line[k]=y
    if(++k===whole)k=0
  }
}
const noise=(out:Float32Array,random:()=>number,gain=1)=>{for(let i=0;i<out.length;i++)out[i]+=gain*(random()*2-1)}
function sweep(out:Float32Array,from:number,to:number,fall:number,gain:number,ring:number){
  let p=0
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate
    p+=TAU*(to+(from-to)*Math.exp(-t/fall))/sampleRate
    out[i]+=gain*Math.sin(p)*Math.exp(-t/ring)
  }
}
function drive(out:Float32Array,amount:number){for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*amount)}

function power(out:Float32Array,f:number,muted:boolean,random:()=>number){
  const ring=muted?.32:5,soft=muted?.46:.24
  for(const [ratio,gain] of [[1,.6],[1.4983,.48],[2.003,.36]] as const)pluck(out,f*ratio,gain,ring,soft,.13,random)
  highpass(out,95)
  if(muted)shape(out,t=>Math.exp(-t*7))
  drive(out,muted?6:7.5)
  // A guitar cabinet passes little above 4 kHz. Without it this is fizz.
  lowpass(out,()=>4300)
  highpass(out,110)
}

type Baker=(out:Float32Array,f:number,random:()=>number)=>void
const bakers:Record<string,Baker>={
  bandura(out,f,random){
    pluck(out,f,.9,2.4,.3,.17,random);pluck(out,f*1.0012,.5,1.9,.36,.31,random)
    const body=new Float32Array(1600);sweep(body,210,150,.02,.16,.018)
    for(let i=0;i<body.length;i++)out[i]+=body[i]
  },
  cymbal(out,f,random){for(const [d,g] of [[-.0021,.5],[0,.6],[.0024,.5]])pluck(out,f*(1+d),g,1.9,.16,.11,random)},
  clean(out,f,random){pluck(out,f,.8,2.8,.42,.27,random);pluck(out,f*1.0018,.4,2.4,.42,.2,random);lowpass(out,()=>5200)},
  reed(out,f,random){saws(out,f,[-7,6],.4,random,0,5200);lowpass(out,()=>3800);shape(out,t=>Math.min(1,t/.02))},
  flute(out,f,random){
    let p=0,air=0
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate,swell=Math.min(1,t/.055)
      p+=TAU*f*(1+.0045*Math.min(1,Math.max(0,t-.22)*3)*Math.sin(TAU*5.1*t)-.012*Math.exp(-t*40))/sampleRate
      air+=((random()*2-1)-air)*.35
      out[i]=swell*(Math.sin(p)+.2*Math.sin(2*p)+.1*Math.sin(3*p)+air*(.05+.22*Math.exp(-t*22)))
    }
  },
  strings(out,f,random){saws(out,f,[-9,-3,4,10],.25,random,0,6500);lowpass(out,()=>2300);shape(out,t=>Math.min(1,t/.32))},
  bass(out,f,random){
    saws(out,f,[0],.62,random,0,2600);sweep(out,f,f,1,.6,2.4)
    lowpass(out,t=>320+1500*Math.exp(-t*9));shape(out,t=>Math.min(1,t/.004)*Math.exp(-t*1.1))
  },
  chugLeft:(out,f,random)=>power(out,f,true,random),chugRight:(out,f,random)=>power(out,f*1.0021,true,random),
  powerLeft:(out,f,random)=>power(out,f,false,random),powerRight:(out,f,random)=>power(out,f*1.0021,false,random),
  lead(out,f,random){
    saws(out,f,[-4,5],.4,random,16,7000);drive(out,2.6);lowpass(out,()=>3300)
    shape(out,t=>Math.min(1,t/.012)*(.72+.28*Math.exp(-t*4)))
  },
  pad(out,f,random){
    saws(out,f,[-11,-5,0,6,12],.2,random,0,6000);lowpass(out,t=>900+700*Math.min(1,t/1.6));shape(out,t=>Math.min(1,t/.28))
  },
  sub(out,f){
    let p=0
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate
      p+=TAU*f/sampleRate
      // Second and third partials keep the line audible on a phone speaker.
      out[i]=Math.min(1,t/.012)*Math.exp(-t*.35)*(Math.sin(p)+.34*Math.sin(2*p)+.14*Math.sin(3*p))
    }
  },
  epiano(out,f){
    let p=0
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate
      p+=TAU*f/sampleRate
      const tine=.22*Math.exp(-t*13)*Math.sin(p*7)
      out[i]=Math.min(1,t/.003)*Math.exp(-t*1.5)*(Math.sin(p+1.1*Math.exp(-t*3.2)*Math.sin(p)+tine)+.28*Math.sin(p*.9988))
    }
  },
  drop(out,f,random){saws(out,f,[-5,5],.45,random,0,9000);lowpass(out,t=>500+5200*Math.exp(-t*13));shape(out,t=>Math.exp(-t*3.4))},
  soft(out,f,random){saws(out,f,[-3,4],.42,random,11,5000);lowpass(out,t=>700+1500*Math.exp(-t*2.4));shape(out,t=>Math.min(1,t/.045))},
  super(out,f,random){
    saws(out,f,[-17,-10,-4,0,5,11,18],.17,random,0,10500);lowpass(out,t=>5200+3600*Math.exp(-t*8))
    highpass(out,180);shape(out,t=>Math.min(1,t/.006)*(.7+.3*Math.exp(-t*7)))
  },
  organ(out,f){
    const p=[0,0,0,0,0]
    const partials=[[1,.9],[2,.62],[3,.4],[4,.22],[6,.12]] as const
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate
      let x=0
      partials.forEach(([n,g],k)=>{p[k]+=TAU*f*n/sampleRate;x+=g*Math.sin(p[k])*(1+.8*Math.exp(-t*30*n))})
      out[i]=x*Math.min(1,t/.002)*Math.exp(-t*2.2)
    }
  },
  kick(out,_,random){
    sweep(out,170,49,.028,1,.13);noise(out.subarray(0,160),random,.3);drive(out,1.7)
  },
  snare(out,_,random){
    noise(out,random,.8);highpass(out,900);shape(out,t=>Math.exp(-t*17))
    sweep(out,260,186,.02,.45,.05)
  },
  clap(out,_,random){
    noise(out,random);highpass(out,850);lowpass(out,()=>5200)
    shape(out,t=>t<.033?Math.exp(-(t%.011)*260):Math.exp(-(t-.033)*20))
  },
  hat(out,_,random){noise(out,random);highpass(out,8500);highpass(out,7000);shape(out,t=>Math.exp(-t*75))},
  open(out,_,random){noise(out,random);highpass(out,7600);highpass(out,6000);shape(out,t=>Math.exp(-t*14))},
  crash(out,_,random){noise(out,random);highpass(out,4800);highpass(out,2600);shape(out,t=>Math.min(1,t/.004)*Math.exp(-t*2.8))},
  rim(out,_,random){sweep(out,1900,1650,.01,.6,.016);sweep(out,820,800,.01,.5,.02);noise(out.subarray(0,60),random,.25)},
  shaker(out,_,random){noise(out,random);highpass(out,5200);shape(out,t=>Math.min(1,t/.018)*Math.exp(-t*42))},
  tambourine(out,_,random){
    noise(out,random,.5);highpass(out,6500)
    for(const f of [5210,6870,8340])sweep(out,f,f,1,.22,.05)
    shape(out,t=>Math.exp(-t*24))
  },
  drum(out,f,random){sweep(out,f*1.5,f,.035,1,.2);noise(out.subarray(0,500),random,.22);lowpass(out,()=>2600)},
  tom(out,f,random){sweep(out,f*2.6,f*1.5,.05,1,.17);noise(out.subarray(0,300),random,.2);drive(out,1.4)}
}

export function bake(voice:string,midi:number){
  const out=new Float32Array(Math.ceil(strips[voice].seconds*sampleRate))
  bakers[voice](out,hertz(midi),seeded(midi*131+voice.length*7+voice.charCodeAt(voice.length-1)))
  // Every sample leaves at the same peak, so `gain` above is the whole mix.
  let peak=1e-6
  for(const x of out)peak=Math.max(peak,Math.abs(x))
  const tail=Math.min(out.length,.012*sampleRate)
  for(let i=0;i<out.length;i++)out[i]*=.9/peak*Math.min(1,(out.length-1-i)/tail)
  return out
}

// Half a second of noise and a passing whistle, as when a dial is turned.
export function tuningStatic(){
  const out=new Float32Array(.62*sampleRate),random=seeded(77)
  let a=0,b=0,p=0
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate/.62
    const c=1-Math.exp(-TAU*(700+3600*Math.sin(Math.PI*t)**2)/sampleRate)
    a+=(random()*2-1-a)*c;b+=(a-b)*.045
    p+=TAU*(420+2300*Math.abs(t-.55))/sampleRate
    out[i]=Math.sin(Math.PI*t)**.6*((a-b)*(.45+.35*Math.sin(t*39)*Math.sin(t*17))+.05*Math.sin(p)*Math.sin(Math.PI*t))
  }
  return out
}
