import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

type Obstacle=(x:number,z:number,r:number)=>boolean
const frame=0x524b42,lintel=0xbebbb0
// The plain centre sash (cell 2) has no domestic curtains or blinds.
// Vary its tint, keeping the same glass along a run at every LOD.
const glass=[0x877e70,0x79766b,0x928a7b,0x817d73,0x716e64]

// Narrow service windows and sectional doors belong to long, otherwise
// blank industrial walls. Keep existing shops and archways in charge.
export function workshopWall(f:Face,top:number,levels:number,height:Elevation,lod:0|1|2,blocked?:Obstacle){
  if(f.length<18)return
  const n=Math.min(25,Math.floor(f.length/5.8)),bay=f.length/n
  const grade=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  const centre=grade(f.length/2)
  if(top-centre<2.8)return
  const rise=(top-centre)/levels
  if(rise<2.45)return
  for(let i=0;i<n;i++){
    const x=(i+.5)*bay,y=grade(x)
    const door=i%6===1&&top-y>3&&[1.8,4.6].every(d=>!blocked?.(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u,1.43))
    for(let j=door?1:0;j<levels;j++){
      const h=top-(levels-1-j)*rise-.65
      const sill=Math.max(h-1.18,y+1.42)
      if(h-sill<.5)continue
      const w=Math.min(4.8,bay-.74)
      f.pane(x,sill,w,h-sill,.065,2,glass[(i+3*j)%glass.length],true)
      if(lod===2)continue
      f.box(x,sill-.09,w+.17,.1,.16,.18,lintel)
      for(const d of [-.25,0,.25])f.box(x+w*d,sill,.068,h-sill,.11,.13,frame)
      if(!lod)f.box(x,sill+(h-sill)*.77,w,.055,.12,.14,frame)
    }
    if(door){
      const h=Math.min(3.6,top-y-.54)
      f.panel(x,y-.12,3.84,h+.12,.07,frame)
      if(lod<2){
        f.box(x,y-.04,3.62,h-.08,.116,.065,0x687571)
        f.box(x,y+h,4.25,.18,.42,.45,lintel)
        if(!lod)for(let k=1;k<7;k++)f.box(x,y+h*k/7,3.61,.033,.133,.025,frame)
      }
    }
    if(lod<2&&i)f.box(i*bay,y-.2,.33,top-y+.15,.21,.24,lintel)
  }
}
