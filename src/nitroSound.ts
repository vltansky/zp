// Procedural nitro sound: a band-passed hiss that rises with the burn, a low
// rumble under it and a short release burst when the burn starts. It owns
// a lazy context like the horn, so a silent session never creates one.
export function nitroMix(boost:number,audible:boolean,desktop=false){
  const b=audible?Math.min(1,Math.max(0,boost)):0
  if(desktop)return {hiss:.103*b,rumble:.094*b,band:950+2300*b,pitch:39+38*b}
  return {hiss:.075*b,rumble:.068*b,band:900+1900*b,pitch:42+29*b}
}

export function nitroSound(){
  let ctx:AudioContext|undefined
  try{ctx=new AudioContext()}catch{return}// No WebAudio means a silent boost, not a broken frame.
  const master=ctx.createGain(),hiss=ctx.createGain(),rumble=ctx.createGain()
  master.gain.value=1;hiss.gain.value=rumble.gain.value=0
  master.connect(ctx.destination)
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const source=ctx.createBufferSource();source.buffer=noise;source.loop=true
  const band=ctx.createBiquadFilter();band.type='bandpass';band.Q.value=.8
  source.connect(band).connect(hiss).connect(master)
  const motor=ctx.createOscillator();motor.type='sawtooth'
  const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=260
  motor.connect(low).connect(rumble).connect(master)
  source.start();motor.start()
  let was=false,idle=0,last=0
  function burst(c:AudioContext,desktop:boolean){
    const shot=c.createBufferSource(),air=c.createBiquadFilter(),env=c.createGain(),t=c.currentTime
    shot.buffer=noise;air.type='highpass';air.frequency.setValueAtTime(1400,t);air.frequency.exponentialRampToValueAtTime(420,t+.38)
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(desktop?.16:.11,t+.015);env.gain.exponentialRampToValueAtTime(.001,t+.42)
    shot.connect(air).connect(env).connect(master)
    shot.start(t,Math.random());shot.stop(t+.45)
  }
  return {
    frame(boost:number,active:boolean,audible:boolean,desktop=false){
      const c=ctx!,now=performance.now(),dt=last?(now-last)/1000:0
      last=now
      // Idle seconds stay suspended so the loop costs nothing between burns.
      idle=active||boost>.01?0:idle+dt
      if(idle>1.5){if(c.state==='running')void c.suspend();was=active;return}
      if(c.state==='suspended')void c.resume()
      if(active&&!was&&audible)burst(c,desktop)
      was=active
      const mix=nitroMix(boost,audible,desktop),t=c.currentTime
      hiss.gain.setTargetAtTime(mix.hiss,t,.06)
      rumble.gain.setTargetAtTime(mix.rumble,t,.08)
      band.frequency.setTargetAtTime(mix.band,t,.1)
      motor.frequency.setTargetAtTime(mix.pitch,t,.1)
    }
  }
}
