import {sound} from '../radio.ts'

// The stage plays a little tune of our own, a polka in the manner of a village
// accordion, and the counters hum with voices. Both are synthesized, nothing is
// recorded or borrowed. Steps of a minor scale, eighth notes, "." holds.
const tune='5.43 2.0. 2345 4.2. 5.43 2.0. 2432 0... 7.76 5.4. 4567 6.4. 5.43 2.0. 2432 0...'.replaceAll(' ','')
const scale=[0,2,3,5,7,8,10,12],chords=[0,0,3,0,0,0,4,0,2,0,3,3,0,0,4,0]
const eighth=.215,root=220
const hz=(semitone:number)=>root*2**(semitone/12)

export function fairSound(){
  let at=0,step=0,out:GainNode|undefined,voices:GainNode|undefined,own:AudioContext|undefined
  function build(audio:AudioContext){
    own=audio
    const soft=audio.createBiquadFilter()
    soft.type='lowpass';soft.frequency.value=2300
    out=audio.createGain();out.gain.value=0
    out.connect(soft).connect(audio.destination)
    // A murmur: noise shaped like speech that swells and falls.
    const n=audio.sampleRate*6,buffer=audio.createBuffer(1,n,audio.sampleRate),data=buffer.getChannelData(0)
    let low=0
    for(let i=0;i<n;i++){
      const t=i/n*Math.PI*2
      low+=.11*(Math.random()*2-1-low)
      data[i]=low*(.45+.2*Math.sin(t*17)+.17*Math.sin(t*29+1)+.14*Math.sin(t*41+2))
    }
    const hum=audio.createBufferSource(),band=audio.createBiquadFilter()
    hum.buffer=buffer;hum.loop=true;band.type='bandpass';band.frequency.value=520;band.Q.value=.7
    voices=audio.createGain();voices.gain.value=0
    hum.connect(band).connect(voices).connect(audio.destination);hum.start()
  }
  function note(audio:AudioContext,f:number,t:number,length:number,level:number){
    const shape=audio.createGain()
    shape.gain.setValueAtTime(0,t);shape.gain.linearRampToValueAtTime(level,t+.02)
    shape.gain.setValueAtTime(level*.8,t+length-.04);shape.gain.linearRampToValueAtTime(0,t+length)
    shape.connect(out!)
    // Two reeds a little out of tune.
    const reeds=[-6,7].map(cents=>{
      const o=audio.createOscillator()
      o.type='sawtooth';o.frequency.value=f;o.detune.value=cents
      o.connect(shape);o.start(t);o.stop(t+length+.02)
      return o
    })
    reeds[1].onended=()=>shape.disconnect()
  }
  return {
    frame(audio:AudioContext|undefined,stage:number,stalls:number,paused:boolean){
      if(!audio||audio.state!=='running')return
      const near=stage<75&&!sound.muted&&!paused,busy=stalls<30&&!sound.muted&&!paused
      if(!near&&!busy&&!out)return
      if(own!==audio)build(audio)
      const t=audio.currentTime
      out!.gain.setTargetAtTime(near?.16/(1+(stage/11)**2):0,t,.25)
      voices!.gain.setTargetAtTime(busy?.5/(1+(stalls/9)**2):0,t,.4)
      if(!near){at=0;return}
      if(at<t)at=t+.05
      for(;at<t+.5;at+=eighth,step=(step+1)%tune.length){
        const c=tune[step]
        if(c!=='.'){
          let long=1
          while(tune[(step+long)%tune.length]==='.'&&long<4)long++
          note(audio,hz(scale[Number(c)]+12),at,eighth*long*.92,.34)
        }
        const chord=scale[chords[Math.floor(step/4)]]
        if(step%2===0)note(audio,hz(chord+(step%4?7:0))/2,at,eighth*.8,.34)
        else for(const k of [0,3,7])note(audio,hz(chord+k),at,eighth*.45,.09)
      }
    },
    crunch(audio:AudioContext|undefined){
      if(!audio||sound.muted||audio.state!=='running')return
      const t=audio.currentTime+.3,n=Math.floor(audio.sampleRate*.16),buffer=audio.createBuffer(1,n,audio.sampleRate),data=buffer.getChannelData(0)
      for(let i=0;i<n;i++)data[i]=(Math.random()*2-1)*(1-i/n)**2*(Math.random()>.86?1:.25)
      const source=audio.createBufferSource(),band=audio.createBiquadFilter(),level=audio.createGain()
      source.buffer=buffer;band.type='bandpass';band.frequency.value=1900;level.gain.value=.16
      source.connect(band).connect(level).connect(audio.destination);source.start(t)
      source.onended=()=>level.disconnect()
    }
  }
}
