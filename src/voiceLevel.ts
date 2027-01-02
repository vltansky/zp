// One envelope per speaker, before spatial attenuation. Look at the whole
// 60 ms packet so even its first sample is bounded. Never lift background noise.
export function voiceLevel(){
  let gain=1
  return (samples:Int16Array,data:Float32Array)=>{
    let peak=0,energy=0
    for(let i=0;i<samples.length;i++){
      const v=samples[i]/32768
      peak=Math.max(peak,Math.abs(v))
      energy+=v*v
    }
    const rms=Math.sqrt(energy/samples.length)
    const ceiling=Math.min(1,.5/peak,.1/rms)
    gain=Math.min(gain,ceiling)
    // Release over several packets. Ramp within each packet to avoid gain steps.
    const step=(ceiling-gain)*.16/samples.length
    for(let i=0;i<samples.length;i++){
      gain+=step
      data[i]=samples[i]*gain/32768
    }
    return {limited:ceiling<1,level:rms*gain,peak}
  }
}

// Final stereo safety net for overlapping voices and peaks introduced by HRTF.
// Web Audio clamps the curve input at +/-1. Leave ordinary speech untouched.
export const voiceCurve=()=>Float32Array.from({length:2049},(_,i)=>{
  const x=i/1024-1
  return Math.abs(x)<=.5?x:Math.sign(x)*(.5+.25*Math.tanh((Math.abs(x)-.5)*4))
})
