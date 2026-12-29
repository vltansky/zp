// Read-only access to the planner in the probe's in-memory bundle.
export const replayHook=[/^function facadeWalks\(/gm,
  'export {blocked,clearThreshold,walls,distance,target,nearest,pathLink,sobornyi155Wings};\n$&']

// Repeat the ordinary facadeWalks point checks on the finished World.
// Verify the original destination before interpreting any alternative.
export function screen(api,w,b,p){
  const {blocked,clearThreshold,walls,distance,target,nearest,pathLink}=api
  const faces=walls(b).map(f=>({f,d:distance(p,nearest(...p,f.a,f.end))})).sort((a,b)=>a.d-b.d)
  if(!faces.length||faces[0].d>.05||faces[1]?.d<.05)return {status:'uncertain wall'}
  const {f}=faces[0]
  if(Math.hypot(p[0],p[1]+144)<120||blocked(b,f,p))return {status:'blocked'}
  if(!clearThreshold(...p,(f.end[0]-f.a[0])/f.length,(f.end[1]-f.a[1])/f.length,
    (x,z,r)=>w.wall(x,z,r),(x,z)=>w.wet(x,z)))return {status:'threshold'}
  const lane=target(w,f,p,true)
  const e=lane&&w.street(...lane).edge
  const service=lane&&e&&distance(p,lane)<=13&&e.r.type==='service'&&e.len>=10&&
    e.r.w<5.4&&distance(p,lane)>=e.r.w/2+2.45
  const to=service?lane:pathLink(w,f,p)
  if(!to)return {status:'no route'}
  // A nearby road from street() need not be the path itself. Require a
  // unique owner of the selected centreline point before comparing IDs.
  const owners=new Set()
  for(const {a,b:end,r} of w.near(...p).edges){
    if(r.bridge||(service?r.type!=='service':!['footway','pedestrian','path'].includes(r.type)))continue
    if(distance(to,nearest(...to,a,end))<.001)owners.add(r.id)
  }
  return {f,to,status:service?'service':'path',owner:owners.size===1?[...owners][0]:null}
}

export function replay(api,w,b,walks,sides){
  if(!walks.some(t=>t.source==='facade'))return []
  if(api.sobornyi155Wings(b))return walks.flatMap(({source},walk)=>
    source==='facade'?[{walk,status:'special wings'}]:[])
  const {distance}=api
  const candidates=walks.map(({p})=>{
    const ranked=sides.map(([,,x,z],call)=>({call,q:[x,z],d:distance(p,[x,z])})).sort((a,b)=>a.d-b.d)
    if(!ranked.length||ranked[1]?.d-ranked[0].d<1e-6)return null
    const {q,call}=ranked[0]
    return {call,next:screen(api,w,b,q)}
  })
  return walks.flatMap(({source,p,to},walk)=>{
    if(source!=='facade')return []
    const original=screen(api,w,b,p)
    const row={walk,original:original.status,control:!!original.to&&distance(original.to,to)<.01}
    if(!row.control)return {...row,status:'control failed'}
    if(!candidates[walk])return {...row,status:'no unique call'}
    const {call,next}=candidates[walk]
    Object.assign(row,{call,trial:next.status,original_id:original.owner,trial_id:next.owner})
    if(candidates.some((c,j)=>j!==walk&&c?.call===call))return {...row,status:'shared call'}
    if(!next.to)return {...row,status:next.status}
    if(next.f.edge!==original.f.edge)return {...row,status:'different edge'}
    const shift=distance(to,next.to)
    Object.assign(row,{end_x:next.to[0],end_z:next.to[1],shift_m:shift})
    if(walks.some((other,j)=>j!==walk&&(distance(other.to,next.to)<4||
      (candidates[j]?.next.to&&distance(candidates[j].next.to,next.to)<4))))return {...row,status:'spacing'}
    if(next.owner==null||original.owner==null)return {...row,status:'unknown road'}
    return {...row,status:next.owner===original.owner&&next.status===original.status?'same road':'other road'}
  })
}
