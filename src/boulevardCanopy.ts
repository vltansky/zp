import {blocksMemorialView} from './monumentPlan.ts'
import {distance,inArea,nearest,random,size,type Cell,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {onPaving,pavement} from './pavement.ts'
import {nearStem} from './stemClearance.ts'
import {parkWalks} from './parkWalks.ts'
import {promenade} from './boulevard.ts'
import type {Point} from './types.ts'

// Only the stretches with overlapping crowns on the overhead views.
// The road axes are surveyed. Trunks inside the canopy are inferred.
const paired=new Set([36771912,163080383,36771914,164433941])
const park=new Set([36902348,944241473])
// Include both banks when a boulevard is mapped as separate pedestrian
// ways. Vehicle boulevards still require a surveyed planting corridor.
const promenadeWay=(r:{type:string;name?:string})=>r.type==='pedestrian'&&/бульвар/iu.test(r.name??'')
const hard=new Set(['parking','water','sand','pitch','pedestrian','square','playground','flowerbed'])
const apron={type:'pedestrian',p:promenade}
interface Crown {x:number;z:number;h:number;species:number;diameter:number}
// Small groups on the open wedge toward Portova. Leave the diagonal
// gaps between them clear, as visible in the aerial view.
const head:Point[]=[
  [-881,-1615],[-873,-1616],[-864,-1608],[-879,-1626],[-871,-1631],
  [-861,-1640],[-852,-1636],[-847,-1626],[-852,-1618],[-835,-1639],
  [-830,-1649],[-843,-1655],[-823,-1670],[-814,-1662],[-806,-1674],
  [-812,-1620],[-803,-1625],[-794,-1619],[-789,-1633],[-777,-1621]
]
const cache=new WeakMap<Cell,Crown[]>()

export function boulevardCanopy(w:World,c:Cell){
  const saved=cache.get(c)
  if(saved)return saved
  const trees:Crown[]=[]
  // Cache per page, never across World instances. All three LODs must
  // see the same crowns even while a neighbouring tile is being replaced.
  cache.set(c,trees)
  const roads=c.edges.filter(e=>paired.has(e.r.id)||park.has(e.r.id)||promenadeWay(e.r))
  const grove=head.filter(([x,z])=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j)
  if(!roads.length&&!grove.length)return trees
  const {walks,margins}=pavement(w,c)
  const fixtures=parkWalks(w,c)
  function open(x:number,z:number){
    const p:Point=[x,z]
    if(blocksMemorialView(x,z)||inArea(x,z,apron)||onPaving(walks,x,z)||onPaving(margins,x,z))return false
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+1.28))return false
    if(c.crossings.some(o=>inCrossing(o,x,z,4))||c.walks.some(o=>o.to&&distance(p,nearest(x,z,o.p,o.to))<2))return false
    if(c.areas.some(o=>hard.has(o.type)&&inArea(x,z,o)))return false
    if(c.items.some(o=>distance(p,o.p)<4)||c.covers.some(o=>distance(p,o.p[0])<4))return false
    if(c.treeRows?.some(row=>row.stems.some(([u,v])=>Math.hypot(x-u,z-v)<5)))return false
    if(w.city.places.some(o=>distance(p,nearest(x,z,o.p,o.target))<5))return false
    if(fixtures.some(f=>Math.hypot(x-f.x,z-f.z)<(f.kind==='tree'?5.2:2.65)))return false
    if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<5.4))return false
    return !nearStem(w,x,z,5.2)&&!w.wall(x,z,3.1)&&!w.wet(x,z)
  }
  for(const [x,z] of grove){
    if(!open(x,z))continue
    const h=7+Math.abs(x+z)%6
    trees.push({x,z,h,species:Math.abs(x)%3,diameter:h*.87})
  }
  for(const {r,a,b,start,len,total} of roads){
    const dual=paired.has(r.id),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    // Anchor to the full way so the rows continue through bends and
    // never restart at a tile boundary. Stagger the two banks.
    for(const sign of [-1,1]){
      const phase=sign<0?3:7,step=dual?9:10
      for(let n=Math.max(0,Math.ceil((start-phase)/step));phase+n*step<Math.min(total-3,start+len);n++){
        const d=phase+n*step-start,px=a[0]+dx*d,pz=a[1]+dz*d
        if(dual&&(pz<35||Math.hypot(px-19.28,pz-454.73)<33))continue
        const rnd=random(r.id+n*421+sign)
        for(const gap of [3.5,5.65,8.6]){
          const offset=sign*(r.w/2+gap+rnd()*.8)
          const x=px-dz*offset,z=pz+dx*offset
          if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)break
          if(!open(x,z))continue
          const h=(dual?11:8.5)+rnd()*4.5
          trees.push({x,z,h,species:Math.floor(rnd()*3),diameter:h*(.7+.18*rnd())})
          break
        }
      }
    }
  }
  return trees
}
