import {Face,type Vertex} from '../masonry.ts'
import {shopfronts} from '../storefronts.ts'
import type {Place} from './place.ts'

const id=112577418
export const place:Place={name:'billa',buildings:[[id,{facade:({b,building,ring,top,elevation,lod})=>{
  for(const [i,a] of ring.entries()){
    const main=shopfronts.get(building)?.get(a)?.find(s=>'id' in s.source&&s.source.id===id)
    if(!main)continue
    const f=new Face(a,ring[(i+1)%ring.length],b),x=main.center
    billaSigns(f,x,elevation(f.x+x*f.u,f.z+x*f.v),top,lod)
  }
  // Keep the shared curtain wall, doors and other tenants.
  return false
}}]]}

// September 2015, Yatsenka 2. The roof letters are about four times as
// wide together as they are tall, with the frame showing through the gaps.
function billaSigns(f:Face,x:number,y:number,top:number,lod:number){
  const steel=0x494445,red=0xb62523,yellow=0xffcd19,w=f.length
  f.box(w/2,top-.59,w,.48,4.55,4.69,red,true)
  f.box(w/2,top-1.04,w,.44,.34,.24,0xe6a219)
  if(lod<2)for(let i=1;i<w;i+=3.85)f.box(i,top-.8,.13,.23,4.54,4.61,steel)
  for(const u of [-4.7,-1.9,-.3,1.43,3.8])f.box(x+u,top-.12,.088,3.2,4.13,.12,steel)
  for(const h of [.64,1.92,3.08])f.box(x,top+h,10,.064,4.18,.1,steel)
  const bar=(u:number,v:number,a:number,b:number)=>f.box(x+u,top+.6+v,a,b,4.38,.17,yellow,true)
  bar(-4.56,0,.88,2.52)
  for(const v of [0,.99,1.98])bar(-3.805,v,.63,.54)
  // Two rounded lobes with open counters and a visible metal return.
  for(const v of [.765,1.755]){
    const edge=(i:number,r:number,d:number):Vertex=>{
      const a=Math.PI*(i/8-.5)
      return [x-3.49+r*Math.cos(a),top+.6+v+r*Math.sin(a),d]
    }
    for(let i=0;i<8;i++){
      const a=edge(i,.765,4.38),b=edge(i+1,.765,4.38)
      const c=edge(i+1,.225,4.38),d=edge(i,.225,4.38)
      f.poly(a,b,c,d,yellow)
      f.poly(b,a,edge(i,.765,4.21),edge(i+1,.765,4.21),0xd69914)
      f.poly(d,c,edge(i+1,.225,4.21),edge(i,.225,4.21),0xd69914)
    }
  }
  bar(-1.8,0,.84,2.52)
  for(const u of [-.21,1.52]){
    bar(u,0,.79,2.52)
    bar(u+.75,0,.71,.67)
  }
  for(const s of [-1,1]){
    const a=x+4+s*.79,b=x+4+s*.25
    f.poly([a-.38,top+.6,4.38],[a+.38,top+.6,4.38],[b+.38,top+3.12,4.38],[b-.38,top+3.12,4.38],yellow)
  }
  bar(4,.48,.7,.54)

  // 17 August 2016. Only the BILLA wordmark is legible above the door.
  const h=y+3.02
  f.box(x,h-.08,9.8,1.34,.54,.45,red)
  f.panel(x,h,9.66,1.18,.56,0xe7b849)
  f.panel(x+3.57,h+.08,2.38,1.02,.58,red)
  f.text('BILLA',x+3.57,h+.18,.82,.61,yellow)

  // The blue strip ends just before the entrance banner. The glass
  // below is continuous with the supermarket, without a second portal.
  const left=x-24.6,right=x-5.2,mid=(left+right)/2,blue=0x272474
  f.box(mid,y+2.97,right-left,2.58,.35,.22,blue)
  f.text('ОДЯГ З ЄВРОПИ',mid,y+3.27,1.98,.39,yellow,true)
  f.panel(mid,y+.12,right-left,.18,.29,blue)
}
