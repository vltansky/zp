// Turns probe frames, and optionally a Chrome trace, into named causes.

// Self time per JavaScript function plus garbage collection and GPU process
// tasks inside [from,to], both in trace microseconds.
function sampler(events){
  const mark=events.find(e=>e.name==='freeze-origin')
  if(!mark)throw Error('The trace lost its freeze-origin mark')
  const {pid,tid}=mark,nodes=new Map(),samples=[]
  // Workers have profiles too. Their time runs beside the frame, not inside it.
  const profile=events.filter(e=>e.name==='Profile'&&e.pid===pid&&e.tid===tid)
  const threads=new Map(profile.map(e=>[e.id,e.args.data]))
  for(const e of events){
    if(e.name!=='ProfileChunk'||e.pid!==pid)continue
    const start=threads.get(e.id),data=e.args.data
    if(!start)continue
    start.at??=start.startTime
    for(const n of data.cpuProfile?.nodes??[])nodes.set(e.id+':'+n.id,{name:n.callFrame.functionName||'(anonymous)',line:n.callFrame.lineNumber,parent:n.parent&&e.id+':'+n.parent})
    const ids=data.cpuProfile?.samples??[]
    ids.forEach((id,i)=>{start.at+=data.timeDeltas[i];samples.push({at:start.at,ms:data.timeDeltas[i]/1000,node:e.id+':'+id})})
  }
  const gc=events.filter(e=>e.pid===pid&&e.tid===tid&&e.ph==='X'&&/^(MajorGC|MinorGC)$/.test(e.name))
  const gpuThreads=new Set(events.filter(e=>e.name==='thread_name'&&e.args.name==='CrGpuMain').map(e=>e.pid+':'+e.tid))
  const gpu=events.filter(e=>e.ph==='X'&&gpuThreads.has(e.pid+':'+e.tid)&&e.dur>4000)
  const overlap=(e,from,to)=>Math.max(0,Math.min(to,e.ts+e.dur)-Math.max(from,e.ts))/1000
  return (at,length)=>{
    const from=mark.ts+at*1000,to=from+length*1000,self=new Map()
    for(const s of samples)if(s.at>from&&s.at<=to){
      const n=nodes.get(s.node)
      if(!n||n.name==='(idle)')continue
      let up=n.parent&&nodes.get(n.parent)
      // Name native calls and anonymous code by their caller.
      const via=[n.name]
      while(up&&via.length<3){if(up.name!=='(anonymous)')via.push(up.name);up=up.parent&&nodes.get(up.parent)}
      const name=via.join(' < ')
      self.set(name,(self.get(name)??0)+s.ms)
    }
    const list=[...self].sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,ms])=>k+' '+ms.toFixed(0))
    const total=(rows)=>rows.reduce((n,e)=>n+overlap(e,from,to),0)
    const collected=total(gc)
    if(collected>1)list.unshift('GC '+collected.toFixed(0))
    const top=gpu.map(e=>[e.name,overlap(e,from,to)]).sort((a,b)=>b[1]-a[1])[0]
    if(top?.[1]>4)list.push('GPU process '+top[0]+' '+top[1].toFixed(0))
    return list
  }
}

export function longGaps(run,limit,events){
  const samples=events&&sampler(events)
  return run.frames.filter(f=>f.gap>limit).map(f=>{
    const known=Object.entries(f.scopes).filter(([,s])=>s.ms>1).sort((a,b)=>b[1].ms-a[1].ms)
    const named=Object.values(f.scopes).reduce((n,s)=>n+s.ms,0)
    const causes=known.slice(0,6).map(([name,s])=>`${name} ${s.ms.toFixed(0)}${s.n>1?`/${s.n}`:''}${s.bytes>1e5?` ${(s.bytes/1e6).toFixed(1)}MB`:''}${s.worst&&s.max>5?` (${s.worst} ${s.max.toFixed(0)})`:''}`)
    if(f.work-named>4)causes.push('other script '+(f.work-named).toFixed(0))
    if(f.gap-f.work>12)causes.push('outside the frame '+(f.gap-f.work).toFixed(0))
    return {at:f.at,gap:f.gap,work:f.work,causes,scopes:f.scopes,...(samples?{samples:samples(f.at,f.gap)}:{})}
  })
}

// Where a whole route spends script time: own time and time with callees.
export function hotspots({nodes,samples,timeDeltas},top=28){
  const byId=new Map(nodes.map(n=>[n.id,n])),parent=new Map(),own=new Map()
  for(const n of nodes)for(const c of n.children??[])parent.set(c,n.id)
  samples.forEach((id,i)=>own.set(id,(own.get(id)??0)+Math.max(0,timeDeltas[i])/1000))
  const label=({callFrame:f})=>`${f.functionName||'(anonymous)'}:${f.lineNumber+1}`
  const self=new Map(),total=new Map(),add=(map,key,ms)=>map.set(key,(map.get(key)??0)+ms)
  for(const [id,ms] of own){
    const seen=new Set()
    add(self,label(byId.get(id)),ms)
    // A recursive function counts once per sample.
    for(let at=id;at!==undefined;at=parent.get(at)){
      const name=label(byId.get(at))
      if(!seen.has(name)){seen.add(name);add(total,name,ms)}
    }
  }
  const rank=map=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,top).map(([name,ms])=>`${ms.toFixed(0)} ${name}`)
  return {self:rank(self),total:rank(total)}
}
