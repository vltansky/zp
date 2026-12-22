import {seeded,type Note} from './radioScore.ts'
import {bake,bakedPitch,sampleRate,strips} from './radioVoices.ts'

const pitchKey=(note:Pick<Note,'voice'|'midi'>)=>note.voice+' '+bakedPitch(note.voice,note.midi)

// Bank of baked samples and the mixer of one station. `room` adds a short
// reverberation, which phones skip because it is the dearest node here.
export function radioDeck(ctx:BaseAudioContext,out:AudioNode,level:number,room:boolean){
  const mix=ctx.createGain(),glue=ctx.createDynamicsCompressor(),trim=ctx.createGain()
  glue.threshold.value=-15;glue.ratio.value=3;glue.knee.value=10;glue.attack.value=.006;glue.release.value=.16
  mix.gain.value=.6;trim.gain.value=level
  mix.connect(glue).connect(trim).connect(out)
  const pump=ctx.createGain(),send=ctx.createGain(),nodes:AudioNode[]=[mix,glue,trim,pump,send]
  pump.connect(mix)
  if(room){
    const space=ctx.createConvolver(),random=seeded(9),length=Math.floor(ctx.sampleRate*1.1)
    const tail=ctx.createBuffer(2,length,ctx.sampleRate)
    for(let side=0;side<2;side++){
      const data=tail.getChannelData(side)
      let soft=0
      for(let i=0;i<length;i++){soft+=(random()*2-1-soft)*.42;data[i]=soft*Math.exp(-5.2*i/length)*Math.min(1,i/260)}
    }
    space.buffer=tail
    send.gain.value=.9
    send.connect(space).connect(mix)
    nodes.push(space)
  }else{
    const echo=ctx.createDelay(.5),back=ctx.createGain(),dull=ctx.createBiquadFilter()
    echo.delayTime.value=.19;back.gain.value=.34;dull.frequency.value=2600
    send.gain.value=.5
    send.connect(echo).connect(dull).connect(mix)
    dull.connect(back).connect(echo)
    nodes.push(echo,back,dull)
  }
  const bank=new Map<string,AudioBuffer>(),channels=new Map<string,AudioNode>()
  const channel=(voice:string)=>{
    let input=channels.get(voice)
    if(input)return input
    const {gain,pan,room:share,pump:ducked}=strips[voice],strip=ctx.createGain(),place=ctx.createStereoPanner(),aside=ctx.createGain()
    strip.gain.value=gain;place.pan.value=pan;aside.gain.value=share
    strip.connect(place).connect(ducked?pump:mix)
    place.connect(aside).connect(send)
    nodes.push(strip,place,aside)
    channels.set(voice,input=strip)
    return input
  }
  return {
    // Bakes missing samples until the time budget is spent. True when done.
    prepare(notes:readonly Note[],budget:number){
      const began=performance.now()
      for(const note of notes){
        const name=pitchKey(note)
        if(bank.has(name))continue
        if(performance.now()-began>budget)return false
        const data=bake(note.voice,bakedPitch(note.voice,note.midi)),buffer=ctx.createBuffer(1,data.length,sampleRate)
        buffer.copyToChannel(data,0)
        bank.set(name,buffer)
      }
      return true
    },
    play({voice,midi,length,level}:Note,when:number,ducking:boolean){
      const strip=strips[voice],source=ctx.createBufferSource(),envelope=ctx.createGain()
      const base=bakedPitch(voice,midi)
      source.buffer=bank.get(voice+' '+base)!
      if(base!==60||strip.every<100)source.playbackRate.value=2**((midi-base)/12)
      // Drums ring out. Everything else stops with the written note.
      const end=when+(strip.every>100?strip.seconds:Math.min(length,strip.seconds))
      envelope.gain.setValueAtTime(level,when)
      envelope.gain.setValueAtTime(level,end)
      envelope.gain.linearRampToValueAtTime(0,end+strip.release)
      source.connect(envelope).connect(channel(voice))
      source.onended=()=>envelope.disconnect()
      source.start(when)
      source.stop(end+strip.release+.01)
      if(ducking&&voice==='kick'){
        pump.gain.setTargetAtTime(.38,when,.006)
        pump.gain.setTargetAtTime(1,when+.07,.075)
      }
    },
    close(){for(const node of nodes)node.disconnect();bank.clear();channels.clear()}
  }
}
