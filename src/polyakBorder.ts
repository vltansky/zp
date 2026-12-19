import {distance,nearest,random,type World,type Cell} from './geography.ts'
import {yard} from './islandCourt.ts'
import type {Point} from './types.ts'

type Plant={p:Point;kind:'shrub'|'grass'|'flower';scale:number;angle:number}

// The 3-А footprint and the short timber return share a page. Keep these
// inferred clumps local and seed them separately from the city vegetation.
export function polyakBorder(w:World,c:Cell){
  const plants:Plant[]=[]
  if(c.i!==0||c.j!==-3)return plants
  const house=c.buildings.find(b=>b.id===118587608)
  if(!house)return plants
  const rnd=random(house.id)
  function strip(a:Point,b:Point){
    const len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    return (kind:Plant['kind'],s:number,d:number,scale:number)=>{
      const p:Point=[a[0]+s*u-d*v,a[1]+s*v+d*u]
      const angle=rnd()*Math.PI
      if(w.near(...p)!==c||w.wall(...p,kind==='flower'?.41:1.12)||w.wet(...p))return
      if(c.walks.some(t=>t.to&&distance(p,nearest(...p,t.p,t.to))<1.65)||
        c.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+1))return
      plants.push({p,kind,scale,angle})
    }
  }
  const rail=c.solids.find(r=>r.id==='return/118587614/1')
  if(rail){
    const put=strip(rail.p[0],rail.p[1])
    for(let i=0;i<8;i++)put('flower',.32+i*.53,.52+rnd()*.21,.45+rnd()*.33)
    put('shrub',2.84,1.22,.73)
  }
  // The middle wall is set back by four metres. Plant in broken groups
  // around the two projecting wings, with an open gap under the balcony.
  for(const i of [1,3,5]){
    const a=house.p[i],b=house.p[i-1],len=distance(a,b)
    const put=strip(a,b)
    for(let j=0;j<2;j++){
      const centre=len*(j?.76:.24),depth=1.76+rnd()*1.2
      for(let k=-1;k<=1;k++){
        put('shrub',centre+k*.89,depth+rnd()*.63,.43+rnd()*.58)
        if(i!==5)put('flower',centre+k*.61,depth+1+rnd()*.31,.54+rnd()*.47)
      }
    }
    for(let j=0;j<len*1.9;j++){
      const s=rnd()*len,d=2+rnd()*(i===3?12:9)
      put('grass',s,d,.21+rnd()*.23)
    }
    if(i===5)for(let k=0;k<4;k++)put('shrub',k*.81,8.1+k*.44,.64+rnd()*.55)
  }
  // A loose bank of seed heads and low shrubs breaks up the long verge
  // opposite the end of the service drive. The shortcut remains open.
  const verge=strip(house.p[3],house.p[2])
  for(const [s,d,h] of [[6.1,14.8,.56],[6.78,15.1,.89],[7.72,15.4,1.12],[8.22,14.61,.55],[10.7,15.46,.71]]){
    verge('shrub',s,d,h)
    for(let i=0;i<7;i++)verge('grass',s+rnd()*2-1,d+.68+rnd()*.83,.28+rnd()*.26)
  }
  return plants
}


// The planting locations are courtyard reconstructions. Keep each bed in
// one streaming cell and leave the existing walks and drive headroom clear.
const beds:Point[]=[
  yard(-15,-18),yard(15,16),yard(-16,20),yard(16,-20),yard(1.4,-3.6),
  [-14,-281],[14,-292],[115,-253],[159,-272],[215,-240],[244,-192],[265,-151]
]
export function courtyardBeds(w:World,c:Cell):Plant[]{
  const plants:Plant[]=[]
  for(const [i,[x,z]] of beds.entries()){
    if(w.near(x,z)!==c)continue
    const rnd=random(118587479+i)
    for(let j=0;j<9;j++){
      const angle=rnd()*Math.PI*2
      const radius=.1+rnd()*1.65
      const p:Point=[x+Math.cos(angle)*radius,z+Math.sin(angle)*radius*.64]
      const kind=j===0?'shrub':j<5?'flower':'grass'
      const margin=kind==='shrub'?1.4:.72
      if(w.near(...p)!==c||w.wall(...p,margin)||w.wet(...p))continue
      if(c.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+margin)||
        c.walks.some(d=>d.to&&distance(p,nearest(...p,d.p,d.to))<1.15+margin))continue
      plants.push({p,kind,scale:kind==='flower'?.43+rnd()*.25:.30+rnd()*.30,angle})
    }
  }
  return plants
}
