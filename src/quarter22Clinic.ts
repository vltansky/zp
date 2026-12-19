import {riser,tread} from './entrances.ts'
import {Face} from './masonry.ts'
import {clinic7ColumnDepth,clinic7Columns,clinic7Stair as stair} from './quarter22ClinicPlan.ts'

// The recessed two-storey loggia spans the original inner wall. Keep the
// structural volume and stair profile at every LOD. Trim and rails simplify.
export function clinic7Front(f:Face,y:number,bottom:number,top:number,lod:0|1|2){
  const w=f.length,x=w/2,h=y+stair.rise,stone=0xe5d8b8,brown=0x574139,iron=0x3e3530
  f.panel(x,bottom,w,top-bottom,0,stone,f.batches.brick,2.56,.67)
  for(let i=0;i<=stair.count;i++){
    const lip=stair.landing+tread*i,step=h-i*riser
    f.box(x,step-.31,stair.width,.31,lip,lip,brown,true)
    if(lod<2)f.panel(x,step-.052,stair.width-.05,.021,lip+.006,0xa78f7b)
  }
  const upper=h+3.13,edge=2.39
  f.box(x,upper-.35,w,.35,edge,edge,0xe1d5c1,true)
  f.box(x,top-.24,w,.24,edge+.08,edge+.08,brown,true)
  for(const offset of clinic7Columns){
    f.box(x+offset,h,.5,2.78,clinic7ColumnDepth+.25,.5,0xeee6d8,true)
    if(lod<2)f.box(x+offset,upper,.047,top-upper-.24,edge,.055,iron,true)
  }
  f.box(x,upper+.82,w,.045,edge,.06,iron,true)
  f.box(x,upper+.08,w,.045,edge,.06,iron,true)
  if(lod<2)for(let i=1;i<Math.ceil(w/.19);i++){
    const u=i*.19
    if(u<w-.12)f.box(u,upper+.1,.024,.74,edge,.042,iron,true)
  }
  for(let i=0;i<8;i++){
    const u=(i+.5)*w/8
    for(const sill of [h,upper]){
      const door=sill===h?i===0||i===4||i===7:i===0||i===7
      const base=sill+(door?.013:.69),height=door?2.21:1.62
      f.box(u,base-.045,1.28,height+.12,.047,.07,brown)
      f.pane(u,base,1.15,height,.078,4+i)
      if(door)f.box(u,base+.01,1.13,.47,.091,.045,brown)
    }
  }
}
