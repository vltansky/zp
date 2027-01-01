import type * as T from 'three'
import type {GpuTier} from './gpuTier.ts'
import type {Send} from './telemetrySummaries.ts'
import {GpuTimer} from './gpuTimer.ts'

// Fixed zero-allocation millisecond histogram for exact per-session dt_p95 / fps_p10
// without keeping frame arrays in memory.
const bucketEdges=[
  8,10,12,14,16,17,18,19,20,22,24,26,28,30,33,36,40,45,50,55,60,67,75,85,
  100,120,140,165,200,250,300,400,500,650,800,1000,1300,1600,2000
] as const
const summaryPeriod=300

export function bucketIndex(ms:number){
  for(let i=0;i<bucketEdges.length;i++)if(ms<=bucketEdges[i])return i
  return bucketEdges.length
}

export function percentileFromHistogram(counts:Uint32Array,total:number,p:number){
  if(!total)return 0
  const target=Math.ceil(total*p)
  let seen=0
  for(let i=0;i<counts.length;i++){
    seen+=counts[i]
    if(seen>=target)return i<bucketEdges.length?bucketEdges[i]:bucketEdges[bucketEdges.length-1]
  }
  return bucketEdges[bucketEdges.length-1]
}

export interface PerfSample {
  preset:'low'|'medium'|'high'
  view:string
  gpu?:string
  tier:GpuTier
  gpuMs:number
  shadowMs:number
  probeMs:number
  draws:number
  tris:number
  programs:number
  geoms:number
  textures:number
  heapMb:number
}

// Sampled (default 1-in-4, weight=4) deep performance summary sent alongside zp_play
// to catch regressions in p95 frame pacing, GPU/shadow/probe time, draws and memory.
export function perfMeter(send:Send,included=true,weight=4){
  if(!included){
    return {
      frame(){},
      flush(){}
    }
  }
  let kept=0
  const fresh=(s:PerfSample)=>({
    preset:s.preset,view:s.view,gpu:s.gpu,tier:s.tier,
    seconds:0,frames:0,gpuSum:0,gpuN:0,shadowSum:0,probeSum:0,
    draws:0,tris:0,programs:0,geoms:0,textures:0,heapMb:0,
    stutter250:0,stutter500:0,
    hist:new Uint32Array(bucketEdges.length+1)
  })
  const parts=new Map<string,ReturnType<typeof fresh>>()

  function flush(){
    for(const p of parts.values()){
      if(p.seconds<1||!p.frames)continue
      const p95=percentileFromHistogram(p.hist,p.frames,.95)
      const p90=percentileFromHistogram(p.hist,p.frames,.90)
      send('zp_perf',{
        weight,preset:p.preset,view:p.view,...p.gpu&&{gpu:p.gpu},tier:p.tier,
        seconds:+p.seconds.toFixed(2),
        fps:Math.round(p.frames/p.seconds),
        fps_p10:p90>0?Math.round(1000/p90):0,
        dt_p95_ms:p95,
        ...p.gpuN&&{gpu_ms:+(p.gpuSum/p.gpuN).toFixed(1)},
        shadow_ms:+(p.shadowSum/p.frames).toFixed(2),
        probe_ms:+(p.probeSum/p.frames).toFixed(2),
        draws:Math.round(p.draws/p.frames),
        tris_k:+(p.tris/p.frames/1000).toFixed(1),
        programs:p.programs,geoms:p.geoms,textures:p.textures,
        ...p.heapMb>0&&{heap_mb:Math.round(p.heapMb)},
        ...p.stutter250&&{stutter_250:p.stutter250},
        ...p.stutter500&&{stutter_500:p.stutter500}
      })
    }
    parts.clear()
    kept=0
  }

  return {
    flush,
    frame(dt:number,active:boolean,sample:PerfSample){
      if(!active||dt<=0||dt>2)return
      const key=sample.preset+' '+sample.view
      let p=parts.get(key)
      if(!p)parts.set(key,p=fresh(sample))
      const ms=dt*1000
      p.seconds+=dt
      p.frames++
      p.hist[bucketIndex(ms)]++
      if(sample.gpuMs>0){p.gpuSum+=sample.gpuMs;p.gpuN++}
      p.shadowSum+=sample.shadowMs
      p.probeSum+=sample.probeMs
      p.draws+=sample.draws
      p.tris+=sample.tris
      p.programs=sample.programs
      p.geoms=sample.geoms
      p.textures=sample.textures
      if(sample.heapMb>0)p.heapMb=sample.heapMb
      if(dt>=.25)p.stutter250++
      if(dt>=.5)p.stutter500++
      if((kept+=dt)>=summaryPeriod)flush()
    }
  }
}

type PerfSink={perf:(data:Record<string,string|number>)=>void;onFlush:(fn:()=>void)=>void}
const noopPerf={beginDraw(){},endDraw(){},frame(){}}

// Connects async GPU timing, shadow/probe pass timers and p95 frame histograms to
// zp_perf (1-in-4 sampled, weight=4). Returns no-ops when telemetry is disabled.
export function connectPerf(sink:PerfSink|undefined,renderer:T.WebGLRenderer,tier:GpuTier,
  takeShadowMs:()=>number,takeProbeMs:()=>number,sampleRate=.25){
  if(!sink)return noopPerf
  const included=Math.random()<sampleRate
  if(!included)return noopPerf
  const weight=Math.max(1,Math.round(1/sampleRate))
  const timer=new GpuTimer(renderer.getContext())
  const meter=perfMeter((_event,data)=>{if(data)sink.perf(data)},true,weight)
  sink.onFlush(()=>{timer.reset();meter.flush()})
  const sample:PerfSample={preset:'medium',view:'medium',tier,gpuMs:0,shadowMs:0,probeMs:0,
    draws:0,tris:0,programs:0,geoms:0,textures:0,heapMb:0}
  return {
    beginDraw(){timer.begin()},
    endDraw(){timer.end()},
    frame(dt:number,active:boolean,preset:'low'|'medium'|'high',view:string,draws:number,tris:number){
      const shadowMs=takeShadowMs(),probeMs=takeProbeMs()
      if(!active)return
      sample.preset=preset;sample.view=view
      sample.gpuMs=timer.medianMs();sample.shadowMs=shadowMs;sample.probeMs=probeMs
      sample.draws=draws;sample.tris=tris
      sample.programs=renderer.info.programs?.length??0
      sample.geoms=renderer.info.memory.geometries
      sample.textures=renderer.info.memory.textures
      const mem=(performance as Performance&{memory?:{usedJSHeapSize?:number}}).memory?.usedJSHeapSize
      sample.heapMb=mem?mem/1048576:0
      meter.frame(dt,true,sample)
    }
  }
}
