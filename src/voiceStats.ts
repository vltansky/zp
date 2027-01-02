import {voiceGaps} from './voiceQueue.ts'

// Cumulative per-page checkpoints. No names, positions or audio leave the client
// via telemetry. Count each direction in 60 ms frames, including the gate tail.
// `quality` is the second event: how the talk sounded and whether the microphone worked.
type Send=(data:Record<string,string|number>)=>void
export function voiceStats(send:Send,sendQuality?:Send){
  const data={seconds:0,near_s:0,shown:0,hint:0,listening:0,attempt:0,granted:0,ready:0,
    sent:0,forwarded:0,received:0,played:0,exchange:0,mutes:0,reports:0,off:0,
    entry:'',failure:''}
  const recent={sent:[] as number[],played:[] as number[]}
  const quality={...voiceGaps(),unsent:0,silent:0,losses:0,heard_max:0,unheard:0,lost:''}
  let checkpoint=0,reported=JSON.stringify(quality)
  return {data,quality,
    frame(kind:'sent'|'played',now:number){
      data[kind]++
      if(data.exchange)return
      const times=recent[kind]
      times.push(now)
      if(times.length>9)times.shift()
      if(recent.sent.length===9&&recent.played.length===9&&now-Math.min(recent.sent[0],recent.played[0])<=30000)data.exchange=1
    },
    flush(){
      send({...data,checkpoint:++checkpoint})
      // Most players never talk or listen. A repeat would only spend the quota.
      const current=JSON.stringify(quality)
      if(current===reported)return
      reported=current
      sendQuality?.({...quality,checkpoint})
    },
    resetWindow(){recent.sent.length=recent.played.length=0}
  }
}
