// Two glasses touching: a few inharmonic partials of a thin glass wall,
// struck once and left to ring for half a second. Synthesized, no asset.
export function clink(audio?:AudioContext,muted=false){
  if(!audio||muted||audio.state!=='running')return
  const now=audio.currentTime,out=audio.createGain()
  out.gain.value=.12
  out.connect(audio.destination)
  for(const [f,level,decay] of [[2630,1,.55],[3870,.55,.38],[5410,.3,.22],[1180,.18,.3]]){
    const tone=audio.createOscillator(),gain=audio.createGain()
    tone.frequency.value=f*(.985+Math.random()*.03)
    gain.gain.setValueAtTime(level,now)
    gain.gain.exponentialRampToValueAtTime(1e-4,now+decay)
    tone.connect(gain).connect(out)
    tone.start(now)
    tone.stop(now+decay+.02)
  }
}
