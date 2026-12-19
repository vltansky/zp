import {pick} from '../fittings.ts'
import {Face,type Batches} from '../masonry.ts'
import {cap,ridgedRoof} from '../roofline.ts'
import {sichHouse} from '../sichHouses.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

function cabin(b:Batches,ring:Point[],y:number,bottom:number,id:number,detailed:boolean){
  const top=y+2.86
  const wall=pick([0x997e60,0x8d7356,0x88735d,0xa68e74,0x704f3b],id)
  const roof=pick([0x88735f,0x705e4e,0x5d4938,0x624f42,0x645542],id)
  const sides=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  const longest=sides.reduce((a,v)=>v.length>a.length?v:a)
  const width=sides[(sides.indexOf(longest)+1)%sides.length].length
  cap(b,ring,top,roof)
  if(ring.length===4){
    ridgedRoof(longest,top,width,top+width*.42,width*.39,roof)
    longest.box(2.44,top+.18,.52,width*.41,-width*.31,.55,0xa28d74,true)
    longest.box(2.44,top+width*.41+.18,.65,.12,-width*.31+.06,.68,0x786656,true)
  }
  for(const f of sides){
    const w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,wall,b.stucco,2.42,.42)
    f.box(w/2,top-.27,w+.74,.31,.42,.5,roof)
    if(detailed)for(let i=0;i<16;i++){
      const u=top-.21*i-.17
      f.box(w/2,u-.122,w+.43,.184,.083,.18,pick([wall,0x967e62,0x80674c],id+i))
    }
    if(f===longest){
      f.box(w*.5,y-.14,1.72,2.45,.142,.24,0x553f30)
      f.pane(w*.5,y,1.31,2.21,.17,13,0xd5b091)
      for(const side of [-1,1])f.box(w*.5+side*1.1,y-.58,.18,2.92,1.33,.18,0x765a42,true)
      f.box(w*.5,y+2.27,2.85,.19,1.71,1.78,0x624635)
      f.box(w*.5,y-.62,2.92,.64,1.49,1.55,0x928074)
    }
    if(w>4.1)for(const s of [-1,1]){
      const x=w/2+s*w*.291
      f.box(x,y+.85,1.05,1.11,.154,.22,0xd3b48a)
      f.pane(x,y+.946,.84,.91,.169,0,0x846d5d)
      for(const edge of [-1,1])f.box(x+edge*.742,y+.88,.39,1.14,.137,.12,0x543e2e)
    }
  }
}

// The museum compound has timber kurins and workshops which only carry building=yes.
// sichHouses.ts owns the surveyed ones; the generic cabin covers the rest.
const ids=[...Array.from({length:21},(_,i)=>426020119+i),1087072857]
const hooks:BuildingHooks={shell:({b,building,ring,y,bottom,lod})=>
  sichHouse(building.id,b,ring,y,bottom,lod)||(cabin(b,ring,y,bottom,building.id,lod===0),true)}
export const place:Place={name:'khortytsia-cabins',buildings:ids.map(id=>[id,hooks] as const)}
