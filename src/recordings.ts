// Short mono PCM clips embedded in both builds. Exact frame counts matter
// for looping, so there is no encoder padding or asynchronous decoder.
export const recordingRate=16000
// Three bytes per four base64 characters, two bytes per PCM frame.
export const clipDuration=(pcm:string)=>Math.floor(pcm.replace(/=+$/,'').length*3/8)/recordingRate
export function samples(pcm:string){
  const bytes=atob(pcm),out=new Float32Array(bytes.length/2)
  for(let i=0;i<out.length;i++){
    const word=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8)
    out[i]=(word<<16>>16)/32768
  }
  return out
}
