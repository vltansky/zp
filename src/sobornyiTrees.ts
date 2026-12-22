import {aprilSpacing} from './places/scenery/rememberedYards.ts'
import {finish} from './startupWork.ts'
import {walkWidth} from './pavement.ts'
import {avenueLayout} from './avenueLayout.ts'
import {distance,inArea,key,nearest,size,type World} from './geography.ts'
import {parkWalks} from './parkWalks.ts'
import {avenueCanopy} from './poliakCanopy.ts'
import {nearStem} from './stemClearance.ts'
import type {Point} from './types.ts'
import {nearVergeTree} from './vergeCrowns.ts'

type Rows=Map<number,Point[]>
const cache=new WeakMap<World,{pages:Rows;work?:Generator<void>}>()

// A camera turn can abandon the first page midway through this avenue-wide
// search. Keep its cursor with the world so the next page resumes it. Never
// publish partial rows: placement depends on the spacing of earlier trees.
export function* prepareSobornyiTrees(w:World){
  let state=cache.get(w)
  if(!state){
    const pages:Rows=new Map()
    state={pages,work:placeRows(w,pages)}
    cache.set(w,state)
  }
  while(state.work){
    if(state.work.next().done)state.work=undefined
    else yield
  }
  return state.pages
}

export function sobornyiTrees(w:World){
  return finish(prepareSobornyiTrees(w))
}

// 2009–15 street views show continuous outside rows on this stretch only.
// Infer missing stems, giving surveyed trees and all accesses first choice.
function* placeRows(w:World,pages:Rows){
  const furniture=avenueLayout(w)
  const existing=avenueCanopy(w)
  function clear(p:Point){
    const [x,z]=p,c=w.near(x,z)
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<walkWidth(e.r,true)/2+.9||
      e.wires?.some(s=>s.poles.some(t=>Math.hypot(t.x-x,t.z-z)<1.8))))return false
    if(c.walks.some(d=>d.to&&distance(p,nearest(x,z,d.p,d.to))<1.8))return false
    if(c.crossings.some(t=>{
      const u=x-t.center[0],v=z-t.center[1],side=v*t.dx-u*t.dz
      return Math.abs(side)<t.half+7&&Math.abs(u*t.dx+v*t.dz-side*t.skew)<3.5
    }))return false
    if(c.covers.some(d=>distance(p,d.p[0])<(d.kind==='bus_stop'?8:2)))return false
    if(c.areas.some(a=>(a.use==='platform'||a.type==='parking')&&inArea(x,z,a)))return false
    if(nearStem(w,x,z,4)||nearVergeTree(x,z,4)||w.wall(x,z,1.45)||w.wet(x,z))return false
    if(c.treeRows?.some(r=>r.stems.some(([u,v])=>Math.hypot(x-u,z-v)<4)))return false
    if(existing.some(([u,v])=>Math.hypot(x-u,z-v)<4))return false
    const spacing=aprilSpacing(p),reach=Math.max(8,spacing)
    for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++){
      for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
        const k=key(i,j),cell=w.cells.get(k)
        if(pages.get(k)?.some(q=>distance(p,q)<spacing))return false
        if(furniture.get(k)?.some(f=>distance(p,f.p)<4))return false
        if(cell?.items.some(o=>distance(p,o.p)<(o.type==='bus_stop'?8:o.type==='crossing'?4:1.8)))return false
        if(cell&&parkWalks(w,cell).some(t=>Math.hypot(x-t.x,z-t.z)<(t.kind==='tree'?4:2)))return false
      }
    }
    return !w.city.places.some(t=>distance(p,nearest(x,z,t.p,t.target))<2)
  }
  let samples=0
  for(const r of w.city.roads){
    if(r.type!=='primary'||r.name!=='Соборний проспект'||!r.oneway)continue
    // In X-east, Z-south coordinates, the right normal points to the
    // sidewalk on both carriageways. Carry the spacing around bends.
    let step=3.5
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],len=distance(a,b)
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
      for(;step<len;step+=7){
        const x=a[0]+step*u,z=a[1]+step*v
        if(x< -1135||x>2200)continue
        if(++samples%8===0)yield
        for(const d of [1.65,2.6,1.05,3.7,5.2,6.5]){
          const t=r.w/2+d,p:Point=[x-v*t,z+u*t]
          if(!clear(p))continue
          const k=key(Math.floor(p[0]/size),Math.floor(p[1]/size))
          if(!pages.has(k))pages.set(k,[])
          pages.get(k)!.push(p)
          break
        }
      }
      step-=len
    }
  }
}
