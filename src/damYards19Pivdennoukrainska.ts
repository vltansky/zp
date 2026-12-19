import {floorAboveStairToe,riser,tread,type Staircase} from './entrances.ts'
import type {Face} from './masonry.ts'
import {piv11Bays,piv11Doors} from './quarter19.ts'
import type {Elevation} from './types.ts'

const red=0x865749,basement=0x81746b,cream=0xbfb090,frame=0x716350

function entry(f:Face,stair:Staircase,x:number,bottom:number,grade:Elevation,lod:number){
  const {width,landing,count}=stair
  const y=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,stair)
  f.box(x,bottom,width,y-bottom,landing,landing,red)
  for(let i=1;i<count;i++){
    const step=y-riser*i,out=landing+tread*i
    f.box(x,bottom,width,step-bottom,out,tread,red)
    if(lod===0)f.box(x,step-.025,width,.023,out+.006,.091,0xa17764)
  }
  const doorWidth=count>1?1.57:1.14
  f.panel(x,y,doorWidth+.20,2.14,.046,0x623f33)
  f.panel(x,y+.03,doorWidth,2.04,.065,0x503d30)
  f.pane(x,y+1.05,doorWidth-.20,.88,.071,2,0x7e7770)
  if(lod<2)f.box(x,y+.04,.063,1.99,.093,.048,0x7c6650)
}

export function drawDamYardsPiv11(f:Face,y:number,bottom:number,top:number,rise:number,levels:number,
  grade:Elevation,lod:number,main:boolean){
  const w=f.length,head=y+rise+.02,upperBase=y+.62
  f.panel(w/2,bottom,w,upperBase-bottom,0,basement,f.batches.basement)
  f.panel(w/2,upperBase,w,head-upperBase,0,red,f.batches.stucco)
  f.panel(w/2,head,w,top-head,0,cream,f.batches.brick,1.4)
  f.box(w/2,head-.12,w,.145,.10,.108,0x754b3d)
  f.box(w/2,top-.19,w,.19,.21,.23,0xa3957d)
  const count=main?piv11Bays:3,pitch=w/count
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch,stair=main?piv11Doors.find(s=>s.center===(i+.5)/count):undefined
    if(stair)entry(f,stair,x,bottom,grade,lod)
    for(let j=0;j<levels;j++){
      if(!j&&stair)continue
      const floor=y+j*rise,sill=floor+(j===0?1.21:1.03)
      const windowWidth=main&&i%4===1?1.28:1.63
      const balcony=main&&j>0&&i%5===1
      f.panel(x,sill-.063,windowWidth+.13,1.54,.027,j===0?0x694a3d:frame)
      f.pane(x,sill,windowWidth,1.43,.043,(i+j*3)%9,j===0?0xa7aea2:0xc1b9a6)
      if(balcony){
        f.box(x,sill-.74,1.99,.135,.76,.80,0x7a7465)
        f.box(x,sill-.61,1.98,.81,.77,.071,i===1?0x51665a:0x716555)
        if(j>1)f.pane(x,sill+.20,1.83,1.28,.781,(i+j)%9,0xadb7ad)
      }
    }
    if(lod===2)continue
    // Model the band in bay segments so the horizontal joints stop at
    // door jambs and window reveals instead of cutting across the glass.
    for(let joint=1;joint<=5;joint++){
      const row=upperBase+joint*.43
      if(row>=head-.16)break
      const gap=stair?1.79:row>=y+1.15&&row<y+2.78?(main&&i%4===1?1.44:1.79):0
      const span=(pitch-gap)/2
      for(const side of [-1,1])f.panel(x+side*(gap/2+span/2),row,span,.036,.031,0x624338)
    }
  }
}
