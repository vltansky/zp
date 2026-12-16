import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import {opening} from './fittings.ts'

const trims=[0xe2dbcb,0x989088,0x846954,0xd8d4cb,0x737776]
type Lod=0|1|2

// The two narrow elevations and the continuous balcony screens at 150
// belong to the high slab. The low shop next door has the same address.
export function slabFront(f:Face,edge:number,y:number,rise:number,top:number,lod:Lod,shops:Frontage[]){
  if(edge===2)return false
  const w=f.length
  if(edge===1||edge===3){
    if(lod===2)return true
    for(let j=1;j<12;j++)f.panel(w/2,y+j*rise,w,.037,.025,0x847764)
    for(let i=1;i<4;i++)f.panel(i*w/4,y+.7,.041,top-y-.9,.024,0x81776a)
    if(!lod)f.patina(w/2,top-2.15,w,1.98,.039,1)
    return true
  }
  const span=w/3
  for(let i=0;i<3;i++){
    const x=(i+.5)*span
    if(!shops.some(s=>Math.abs(s.center-x)<s.width/2+span/2)){
      f.pane(x,y+.32,span-.46,2.35,.071,4)
      if(lod===0)for(let k=-2;k<=2;k++)f.box(x+k*span/5,y+.32,.079,2.35,.14,.15,0x524c47)
    }
    for(let j=1;j<12;j++){
      const floor=y+rise*j
      const glass=(j*7+i*13)%11,finish=trims[(j*3+i+Math.floor(j/3))%trims.length]
      f.box(x,floor,span-.15,.87,.74,.8,finish)
      f.box(x,floor-.11,span,.14,.82,.85,0x706254)
      if(glass===3||glass===7){
        for(const s of [-1,1])opening(f,x+s*span/4,floor+.94,2.68,1.59,glass,!lod)
        if(!lod)for(let k=0;k<18;k++)f.panel(x+(k-8.5)*span/18,floor+.06,.027,.79,.758,0x3b3736)
      }else{
        f.pane(x,floor+.88,span-.22,rise-1.02,.69,glass)
        if(lod!==2)for(let k=-3;k<=3;k++)f.box(x+k*span/8,floor+.86,.067,rise-.94,.77,.11,finish)
      }
      f.box(x,floor+.84,span-.1,.076,.79,.11,0x504a43)
    }
    f.box(i*span+.08,y+rise,.23,top-y-rise,.84,.87,0x99846e)
  }
  f.box(w/2,top-.68,w,.77,.89,.94,0x958066)
  f.box(w/2,top+.07,w,.14,.96,1,0x564e47)
  return true
}
