// Mono signed PCM, 60 ms per frame. Only the relay can prepend a guest number.
export const voiceRate=16000,voiceSamples=960,voiceRange=100
type Position={x:number,y:number,z:number}
export function voiceDistance(a:Position,b:Position){
  return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
}
export function voiceGain(distance:number){
  return Math.max(0,1-distance/voiceRange)**2
}
