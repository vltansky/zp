import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'
import {zlataAt,zlataEntrance,zlataHouse} from './zlataYardPlan.ts'

const canopyDepth=2.66,canopyHalf=1.68
const steel=0x4c3b31

export function zlataBay(f:Face,id:number){
  if(id!==zlataHouse||f.u<0)return
  const dx=zlataEntrance[0]-f.x,dz=zlataEntrance[1]-f.z
  const x=dx*f.u+dz*f.v
  if(x>canopyHalf&&x<f.length-canopyHalf&&Math.abs(dx*f.v-dz*f.u)<.06)return x
}

export function zlataPortal(f:Face,x:number,height:Elevation,lod:number){
  const y=height(...zlataEntrance)
  f.panel(x,y-.04,2.94,2.87,.047,0x87483b)
  f.box(x,y,2.19,2.31,.105,.15,0xd5d4c9)
  for(const [u,w] of [[-.74,.50],[0,.84],[.74,.50]]){
    f.pane(x+u,y+.10,w,2.02,.159,5,0x8a9d94)
    f.box(x+u,y+.1,w,.11,.20,.059,0x696c62)
  }
  f.box(x,y+.024,2.85,.085,.43,.49,0xb3a49a)
  f.box(x,y+2.32,2.71,.32,.205,.09,0x664632)
  f.text('ЗЛАТА ПРАГА',x,y+2.378,.29,.26,0xf1d59b)
  for(const d of [.21,canopyDepth])for(const side of [-1,1]){
    const u=side*1.51,bottom=height(...zlataAt(u,d))
    f.box(x+u,bottom,.08,y+2.61-bottom,d+.04,.08,steel,true)
  }
  // This curved canopy is a shallow ribbed roof, with the steel feet
  // colliding through the same plan as the garden fixtures.
  const n=lod===2?6:12
  const roof=(u:number)=>y+2.56+.54*(1-(u/canopyHalf)**2)
  for(let i=0;i<n;i++){
    const u=canopyHalf*(2*i/n-1),v=canopyHalf*(2*(i+1)/n-1)
    const a=roof(u),b=roof(v),tone=i%2?0x675649:0x6d594a
    f.poly([x+u,a,.08],[x+u,a,canopyDepth],[x+v,b,canopyDepth],[x+v,b,.08],tone)
    f.poly([x+v,b-.035,.08],[x+v,b-.035,canopyDepth],[x+u,a-.035,canopyDepth],[x+u,a-.035,.08],tone,.78)
    for(const depth of lod===2?[canopyDepth]:[.09,1.30,canopyDepth]){
      f.poly([x+u,a-.07,depth],[x+v,b-.07,depth],[x+v,b,depth],[x+u,a,depth],steel)
    }
  }
}
