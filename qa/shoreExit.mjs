// A wet perimeter can still connect through other mapped arms. Search
// with Player.free before deciding that an approach is missing. This is
// a static geometric check. Runtime traffic and streamed props are separate.
export function shoreExit(w,player,pier){
  const xs=pier.p.map(p=>p[0]),zs=pier.p.map(p=>p[1])
  const queue=[],seen=new Set()
  const key=(x,z)=>x*131072+z
  const right=Math.max(...xs),bottom=Math.max(...zs)
  for(let x=Math.floor(Math.min(...xs));x<=right;x+=.5)
    for(let z=Math.floor(Math.min(...zs));z<=bottom;z+=.5){
      if(!w.near(x,z).piers?.includes(pier)||!player.free(x,z)||w.pierAt(x,z)!==pier)continue
      queue.push({x,z})
      seen.add(key(x,z))
    }
  const seeds=queue.length
  const moves=[[.5,0],[0,.5],[-.5,0],[0,-.5],[.5,.5],[.5,-.5],[-.5,.5],[-.5,-.5]]
  for(let i=0;i<queue.length;i++){
    const from=queue[i],{x,z}=from
    if(!w.pierAt(x,z)&&!w.wet(x,z)){
      const path=[]
      for(let at=from;at;at=at.parent)path.push([at.x,at.z])
      return {seeds,path}
    }
    for(const [dx,dz] of moves){
      const a=x+dx,b=z+dz,k=key(a,b)
      if(seen.has(k))continue
      // Reconsider the same destination from a different direction if
      // a substep clips a corner. Only enqueue fully clear edges.
      if(!player.free(a,b)||![.125,.25,.375,.5,.625,.75,.875].every(t=>player.free(x+dx*t,z+dz*t)))continue
      seen.add(k)
      queue.push({x:a,z:b,parent:from})
    }
  }
  return {seeds,path:null}
}
