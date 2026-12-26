import {shopMark} from './chains.ts'
import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import type {Building,Elevation} from './types.ts'

// The entrance and smaller tenants still belong to the shop index.
// Only the surrounding cladding replaces residential bays and AC units.
export function marketHall(f:Face,b:Building,top:number,bottom:number,lod:number,elevation:Elevation,shops:Frontage[]){
  const station=b.id===300802201,w=f.length
  const dark=station?0x393c40:0x515963
  const wall=station?0x595a5d:0xb5baba
  const x=w/2,base=top-(station?1.64:1.33)
  f.box(x,bottom,w+.018,base-bottom,.051,.068,wall)
  f.box(x,base,w+.08,top-base,.145,.17,dark)
  f.box(x,top-.16,w+.08,.14,.21,.24,0x898987)
  if(lod<2){
    const count=Math.max(1,Math.round(w/1.45))
    for(let i=0;i<count;i++)f.panel(w*i/count,bottom,.029,base-bottom,.066,dark)
    for(let j=1;j<=4;j++)f.panel(x,base+j*.247,w,.02,.152,0x282a2c)
    for(let j=1;j<6;j++)f.panel(x,base-j*.76,w,.023,.07,dark)
    f.box(x,base-.14,w+.06,.14,.24,.26,0x303238)
  }
  if(station&&shops.some(s=>s.source===b)){
    // The 2021 station photos show a taller portal on the curved volume.
    // Keep the piers on the wall, leaving the glass entrance unobstructed.
    const y=elevation(f.x+x*f.u,f.z+x*f.v)
    for(const side of [-1,1])f.box(x+side*(x-.43),bottom,.82,y+8.24-bottom,.35,.42,dark)
    f.box(x,y+3.42,w,4.86,.36,1.83,0x373a3d,true)
    f.box(x,y+3.33,w+.18,.19,1.52,1.6,0x222529,true)
    f.box(x,y+8.26,w+.2,.18,.51,2.13,0x717478,true)
    shopMark(f,'station',x,y+4.82,w,1.98,.41)
    f.text('00–24',x,y+4.02,.67,.41,0xff4c40,true)
  }else if(station&&f.u>.65&&f.v>.25){
    shopMark(f,'station',x,base+.14,w,1.27,.18)
  }
}
