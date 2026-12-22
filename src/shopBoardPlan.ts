import {hash} from './buildingStyle.ts'
import {cafeFor} from './cafes.ts'
import {chainFor,tenantTag} from './chains.ts'
import {distance,isDrive,isRail,nearest,type Cell,type World} from './geography.ts'
import {pavement} from './pavement.ts'
import {shopObstruction} from './shopContacts.ts'
import {shopPlots} from './shopPaving.ts'
import {hasRetailWall} from './sobornyiPlan.ts'
import {shopDoor,shopfronts,walls} from './storefronts.ts'
import type {Point} from './types.ts'

export type BoardLabel='coffee'|'sale'|'cut'|'entry'
interface ShopBoard {p:Point;angle:number;label:BoardLabel;tone:number;door:Point}
export const boardRadius=.34
const labels=new Map<string,BoardLabel>([
  ['cafe','coffee'],['bakery','coffee'],['pastry','coffee'],['confectionery','coffee'],
  ['clothes','sale'],['shoes','sale'],['bag','sale'],['hairdresser','cut'],['beauty','cut'],
  ['optician','entry'],['florist','entry'],['copyshop','entry'],['travel_agency','entry'],['books','entry'],['toys','entry'],['pet','entry'],['pharmacy','entry']
])
const tones={coffee:0x3a2a20,sale:0xb3202a,cut:0x7c2f55,entry:0x24527d}
const pages=new WeakMap<Cell,ShopBoard[]>()

// An A-board stands beside the steps on the shop's own apron. It is left out
// wherever a mapped or drawn walk, an approach, a door, a tree or a bench
// needs the same ground, so most streets have none.
export function shopBoards(w:World,c:Cell){
  const known=pages.get(c)
  if(known)return known
  const list:ShopBoard[]=[]
  const plan=pavement(w,c),lanes=shopPlots(w,c).flatMap(p=>p.link?[{a:p.link.from,b:p.link.to,width:p.width}]:[])
  const clear=(p:Point)=>!w.wall(...p,boardRadius+.1)&&!w.wet(...p)&&
    [...plan.walks,...plan.margins,...lanes].every(b=>distance(p,nearest(...p,b.a,b.b))>b.width/2+boardRadius+.12)&&
    c.walks.every(d=>distance(p,d.p)>1.9&&(!d.to||distance(p,nearest(...p,d.p,d.to))>1.5))&&
    c.edges.every(e=>e.r.bridge||distance(p,nearest(...p,e.a,e.b))>e.r.w/2+(isDrive(e.r)||isRail(e.r)?1.1:boardRadius+.2))&&
    c.items.every(i=>i.type!=='tree'||distance(i.p,p)>.9)&&
    !shopObstruction(w,p,[p[0]+.05,p[1]])
  for(const b of c.walls){
    const fronts=shopfronts.get(b)
    if(!fronts||hasRetailWall(b.id))continue
    for(const {a,end,length} of walls(b)){
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      const row=fronts.get(a)??[],at=(t:number,d:number):Point=>[a[0]+u*t-v*d,a[1]+v*t+u*d]
      for(const shop of row){
        const {source}=shop,label=labels.get(tenantTag(source)??'')
        if(!label||chainFor(source)||cafeFor(source)||'fascia' in source&&source.fascia)continue
        if(hash(Math.round(a[0]*3+shop.center*17)+b.id%9973)>.5)continue
        const door=shopDoor(shop),along=Math.min(shop.center+shop.width/2-.3,door+2.35)
        if(along<door+1.45||row.some(s=>s!==shop&&Math.abs(shopDoor(s)-along)<1.45))continue
        const p=at(along,1.12)
        if(w.near(...p)!==c||Math.abs(w.height(...p)-w.height(...at(door,1.6)))>.12||!clear(p))continue
        list.push({p,angle:Math.atan2(v,u),label,tone:tones[label],door:at(door,1.6)})
      }
    }
  }
  pages.set(c,list)
  return list
}
