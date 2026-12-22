import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import {shoppingCentre} from '../shoppingCentre.ts'
import {shopDoor,shopfronts,type Frontage} from '../storefronts.ts'
import {retailStyle} from '../retail.ts'
import type {Place} from './place.ts'

const metal=0xd9d8cf,red=0xb51d1e,green=0x12654c
// July 2015, Wikimapia 4950361/62. The mullion spacing and the upper
// advertising panels are estimates. Door centres follow the shop index.
function street(f:Face,grade:number,top:number,lod:number,shops:Frontage[]){
  const w=f.length,m=w/2
  const doors=shops.map(shop=>({x:shopDoor(shop),shop})).sort((a,b)=>a.x-b.x)
  const bank=doors.find(({shop})=>'retail' in shop.source&&shop.source.retail==='bank')
  const store=doors.find(d=>d!==bank)
  const split=bank&&store?(bank.x+store.x)/2:w*.36
  const bay=(a:number,b:number,door=false,display=false)=>{
    if(b-a<.2)return
    const n=door?2:display?1:Math.ceil((b-a)/1.78),span=(b-a)/n
    const y=grade+(door?.08:.64),width=b-a
    const shop=((a+b)/2<split?bank:store)?.shop
    const index=shop?retailStyle(shop.source,0).index:0
    f.panel((a+b)/2,grade-.35,width,3.13,.12,door?metal:0x98774e,f.batches.brick)
    for(let i=0;i<n;i++){
      const c=a+(i+.5)*span
      displayGlass(f,c,y,span-.069,grade+2.69-y,index,[i,n,width],false)
      if(lod<2)f.box(c-span/2,y,.069,grade+2.7-y,.306,.19,metal)
    }
    if(lod<2)f.panel((a+b)/2,grade+2.18,width,.068,.32,metal)
    if(door)f.panel((a+b)/2,grade,width,.53,.32,metal)
    else f.box((a+b)/2,y-.06,width,.06,.34,.15,metal)
  }
  let start=.12
  for(const {x,shop} of doors){
    bay(start,x-.8)
    bay(x-.8,x+.8,true)
    // Centre one display on the mapped tenant, next to its doorway.
    const half=shop.center-x-.8
    if(half>.1){
      bay(x+.8,shop.center+half,false,true)
      start=shop.center+half
    }else start=x+.8
  }
  bay(start,w-.12)
  f.box(m,grade+2.69,w,1.55,.24,.22,metal)
  if(bank){
    f.box(bank.shop.center,grade+2.68,6.56,.38,.84,.75,metal)
    f.text(bank.shop.name,bank.shop.center,grade+3.19,.63,.28,green)
  }
  if(store){
    for(const side of [-1,1])f.box(store.x+side*2.68,grade-.12,.32,2.84,.34,.29,red)
    f.box(store.x,grade+2.79,5.78,1.18,.34,.23,red)
    f.text(store.shop.name,store.x,grade+3.05,.76,.36,0xffffff,true)
    // Hunter, 21 September 2015. A second continuous ribbon below
    // the roof letters, with the steelwork visible between them.
    f.box(m,top-1.37,20.4,1.28,.409,.21,0xde2824)
    f.text('АУДІО - ВІДЕО - ПОБУТОВА ТЕХНІКА',m,top-1.17,.84,.433,0xfff6dd,true)
    f.text(store.shop.name,m,top+.09,1.85,.31,red,true)
    if(!lod)for(const offset of [-4,0,4])f.box(m+offset,top-.1,.09,1.68,.16,.14,0x544c46)
  }
  const panels=[0xb16762,green,0xe9dcd3,red,0xd0bcb0,red,0x9aaca9,0x556777]
  const h=top-grade-5.24
  if(h>.3)for(const [i,tone] of panels.entries()){
    const span=w/panels.length,c=span*(i+.5)
    f.panel(c,grade+4.24,span-.05,h,.23,tone)
    if(!lod)f.panel(c,grade+4.35,span-.12,.095,.25,metal)
  }
}

export const place:Place={name:'sobornyi-226',buildings:[[163553759,{
  facade:({b,building,ring,elevation,y,bottom,top,lod})=>{
    const [a,,,end]=building.p
    if(ring.length!==4||ring[(ring.indexOf(a)+1)%4]!==end)return false
    const grade=elevation((a[0]+end[0])/2,(a[1]+end[1])/2)
    for(const [i,from] of ring.entries()){
      const f=new Face(from,ring[(i+1)%ring.length],b)
      const shops=shopfronts.get(building)?.get(from)??[]
      shoppingCentre(f,building,y,top,bottom,lod,elevation,from===a?[]:shops,building.p.indexOf(from))
      if(from===a)street(f,grade,top,lod,shops)
    }
    return true
  },
}]]}
