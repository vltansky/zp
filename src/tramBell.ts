// The foot gong of a Tatra: two strokes of the bell that transitSound.ts gives
// the trams of the street. Synthesized, no asset.
let bell:AudioContext|undefined
export async function ring(){
  const ctx=bell??=new AudioContext()
  await ctx.resume()
  for(const start of [ctx.currentTime+.01,ctx.currentTime+.29])[905,1476,2310,3480].forEach((hz,i)=>{
    const tone=ctx.createOscillator(),gain=ctx.createGain(),end=start+1.45-i*.26
    tone.frequency.value=hz
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(.085/(1+i*.55),start+.004)
    gain.gain.exponentialRampToValueAtTime(1e-4,end)
    tone.connect(gain).connect(ctx.destination)
    tone.start(start);tone.stop(end+.02)
  })
}
