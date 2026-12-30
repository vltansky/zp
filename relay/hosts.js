// Chooses whose traffic each neighbourhood shares. Clients that announce
// `host=1` follow this choice; older ones still elect a host among themselves.
const join=150,keep=220
// A host that stays silent this long is passed over, and not asked again for a while.
const silence=2500,rest=30000
const range=(a,b)=>Math.hypot(a.pose.x-b.pose.x,a.pose.z-b.pose.z)

// Returns the peers whose host changed. `peers` come in join order, which
// settles every tie the same way on each call.
export function assignHosts(peers,now){
  const all=peers.filter(p=>p.managed&&p.pose)
  for(const p of all)if(p.host===p&&now-Math.max(p.hostSince,p.npcAt??0)>silence)p.unfit=now+rest
  // A hidden tab stops sending poses, yet its last one still said it could host.
  const fit=p=>p.canHost&&!(p.unfit>now)&&now-p.sample<3000
  // Current hosts first, so nobody's street changes without a reason. Of two
  // that have met, the earlier player goes on.
  const hosts=[]
  for(const p of all)if(p.host===p&&fit(p)&&!hosts.some(h=>range(h,p)<join))hosts.push(p)
  const settled=p=>hosts.some(h=>range(h,p)<(p.host===h?keep:join))
  // Then the best connection in each neighbourhood without one. Steps of 50 ms
  // keep join order between similar links.
  const step=p=>Math.floor((p.pose.lag??0)/50)
  for(const p of all.filter(fit).sort((a,b)=>step(a)-step(b)))
    if(!settled(p)&&all.some(q=>q!==p&&!settled(q)&&range(p,q)<join))hosts.push(p)
  const next=new Map()
  for(const p of all){
    const kept=p.host!==p&&hosts.includes(p.host)&&range(p,p.host)<keep?p.host:undefined
    next.set(p,hosts.includes(p)?p:kept??hosts.filter(h=>range(h,p)<join).sort((a,b)=>range(a,p)-range(b,p))[0])
  }
  const followed=new Set([...next].filter(([p,h])=>h&&h!==p).map(([,h])=>h))
  const changed=[]
  for(const [p,h] of next){
    const host=h===p&&!followed.has(p)?undefined:h
    if(p.host===host)continue
    if(host===p)p.hostSince=now
    p.host=host
    changed.push(p)
  }
  return changed
}
