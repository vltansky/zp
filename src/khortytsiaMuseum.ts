import {museumWindow} from './civicPlan.ts'
import type {Face} from './masonry.ts'

const metal=0x414649,stone=0xbcb5a6

// Facade coordinates follow the reversed OSM ring. The rounded end is
// left of the glass entrance when viewed from the mound.
export function museumWall(f:Face,edge:number,bottom:number,top:number,lod:0|1|2,ground:(x:number,z:number)=>number){
  const w=f.length,band=edge>=14&&edge<=21?.68:1.67,fascia=top-band
  f.panel(w/2,bottom,w,top-bottom,0,stone,f.batches.basement,4.8)
  f.box(w/2,fascia-.12,w,.14,.14,.21,metal)
  f.box(w/2,fascia,w,band+.01,.28,.33,0xa8a397)
  f.box(w/2,top-.06,w,.14,.33,.46,0x777669,true)
  if(lod!==2){
    const n=Math.ceil(w/1.56)
    for(let j=0;j<n;j++){
      f.panel((j+.5)*w/n,fascia+.02,w/n-.026,band-.1,.296,0xc4bfb1,f.batches.paint,2,.9+.025*((j+edge)%4))
    }
  }
  if(edge===4){
    const start=w*.28,bay=(w-start-.38)/11
    f.box((start+w)/2,fascia-.29,w-start+.18,.24,.95,1,metal,true)
    for(let i=0;i<11;i++){
      const x=start+(i+.5)*bay
      const y=ground(f.x+x*f.u,f.z+x*f.v)-.32
      f.pane(x,y,bay-.05,fascia-.24-y,.058,i%4,0x708794)
      f.box(x-bay/2,y,.1,fascia-y,.135,.15,metal)
      if(lod===2)continue
      f.box(x,fascia-1.19,bay,.09,.137,.15,metal)
      if(i===4||i===5){
        f.box(x,y+.22,bay-.1,.19,.14,.16,metal)
        f.box(x+(i===4?.76:-.76),y+1.12,.06,.59,.225,.1,0xbfb8a5)
      }
    }
    if(lod<2)for(const x of [start-1.25,start-3.14])f.box(x,fascia-1.79,1.34,.93,.088,.11,0x524e46)
    // Low internal light well. Keep the roof sealed because the mapped
    // footprint has no traversable inner ring.
    f.box(w*.55,top+.02,14,.17,-10,17,0x62655e,true)
    f.box(w*.55,top+.19,13.3,.07,-10.35,16.3,0x738179,true)
    return
  }
  if(edge!==14&&edge!==17&&edge!==3&&edge!==21)return
  const count=Math.floor(w/3.72)
  for(let i=0;i<count;i++){
    const x=(i+.5)*w/count
    const y=ground(f.x+x*f.u,f.z+x*f.v)
    const door=i===Math.floor((count-1)/2)&&edge===14
    const {base,height}=door?{base:y-.23,height:Math.min(2.56,fascia-y)}:museumWindow(y,top)
    if(height<.8)continue
    f.pane(x,base,1.95,height,.07,i%12,0x8e9fa4)
    f.box(x,base+height,2.24,.14,.26,.3,0xd4ccbb)
    if(lod<2){
      for(const side of [-1,1])f.box(x+side,base,.14,height,.15,.18,0xcfc7b7)
      f.box(x,base,.08,height,.12,.1,metal)
    }
  }
}
