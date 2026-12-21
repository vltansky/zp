import type {Point,Road} from '../../types.ts'

// The DEM blends both roads at this grade-separated crossing. Reconstruct
// the missing fill as far as the next junction on each bank. Heights in
// metres are interpolated for vehicle clearance, not survey observations.
export function velycharaBanks(roads:Road[],base:(x:number,z:number)=>number){
  const bridge=roads.find(r=>r.id===263983534&&r.bridge)
  if(!bridge||bridge.p.length!==2)return base
  const ramps=bridge.p.map(([x,z],i)=>{
    const [a,b]=bridge.p[1-i],len=Math.hypot(x-a,z-b)
    const u=(x-a)/len,v=(z-b)/len,run=i?44:72
    const top=i?52.5:51.2
    const end=base(x+run*u,z+run*v)
    return {x,z,u,v,run,top,end}
  })
  return (x:number,z:number)=>{
    const y=base(x,z)
    if(x< -1530||x> -1270||z<275||z>355)return y
    for(const r of ramps){
      const dx=x-r.x,dz=z-r.z,s=dx*r.u+dz*r.v,t=Math.abs(dx*r.v-dz*r.u)
      if(s<=-21||s>=r.run||t>=23)continue
      const weight=Math.min(1,(s+21)/19,(23-t)/16,(r.run-s)/10)
      const target=r.top+(r.end-r.top)*Math.max(0,s)/r.run
      return y+Math.max(0,target-y)*weight*weight*(3-2*weight)
    }
    return y
  }
}

export function seatVelycharaDeck(bridges:Map<Road,Point>,height:(x:number,z:number)=>number){
  for(const [road,ends] of bridges)if(road.id===263983534&&road.p.length===2){
    for(const i of [0,1])ends[i]=height(...road.p[i])-.14
  }
}
