import type {Building} from '../../types.ts'

// The two addresses share a wall. The 2016 outline of no. 10 still
// includes the full eight-vertex section now mapped as Yuvileinyi 81.
export function splitBabury10(byId:Map<number,Building>,revised:Map<Building,Building>){
  const west=byId.get(6152833),east=byId.get(12800385)
  if(!west||!east||west.type!=='apartments'||west.number!=='10'||east.number!=='81'||
    west.p.length!==18||east.p.length!==8||east.type!=='yes'||east.levels!==9)return
  if(!east.p.every(([x,z],i)=>west.p[i+4][0]===x&&west.p[i+4][1]===z))return
  const p=west.p,q=east.p
  revised.set(west,{...west,levels:west.levels??9,p:[...p.slice(0,5),...p.slice(11)],party:[p[4],p[11]]})
  revised.set(east,{...east,type:'apartments',party:[q[0],q[7]]})
}
