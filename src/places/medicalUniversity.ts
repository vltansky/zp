import {Face} from '../masonry.ts'
import {entryOffsets} from '../stairBays.ts'
import {schoolDoor} from '../schoolPorch.ts'
import {medicalBlock} from '../edu/mayakovskyCluster.ts'
import type {Place} from './place.ts'

const blue=0x173f78,ivory=0xeee8d6,metal=0xbfc5c4

// The archive shows a blue fascia continuing over the foyer glazing.
// Anchor the doors to the mapped node, keeping the covered approach clear.
function lobby(f:Face,x:number,y:number,lod:number){
  const w=f.length
  f.box(w/2,y+3.21,w,.38,2.85,2.9,blue,true)
  f.box(w/2,y+3.59,w,.14,2.9,2.96,ivory,true)
  f.box(x,y,12,3.23,.073,.1,blue)
  schoolDoor(f,x,y,2.94,ivory,4)
  f.pane(x,y+2.5,3.11,.59,.11,6,0xc9d6dd)
  for(const side of [-1,1]){
    const u=x+side*2.25
    f.pane(u,y+.08,1.14,3,.12,4,0xa7b9c2)
    if(lod<2){
      f.box(u,y+2.44,1.23,.07,.16,.08,metal)
      f.box(u+side*.61,y,.09,3.2,.16,.09,metal)
      f.box(x+side*3,y+2.93,.12,.28,2.78,2.78,blue,true)
    }
  }
  if(lod===2)return
  const lines=['ЗАПОРІЗЬКИЙ','ДЕРЖАВНИЙ МЕДИЧНИЙ','УНІВЕРСИТЕТ']
  lines.forEach((s,k)=>f.text(s,x+4.43,y+2.02-k*.37,.25,.1,0xf7d184))
  if(!lod)for(const k of [-2,0,2])f.box(x+k,y+3.15,1.12,.06,1.95,.28,ivory)
}

export const place:Place={name:'medicalUniversity',buildings:[[medicalBlock,{
  facade({b,building,ring,y,bottom,top,lod,elevation}){
    const levels=building.levels??7,rise=(top-y-.66)/levels
    for(const [edge,a] of ring.entries()){
      const f=new Face(a,ring[(edge+1)%ring.length],b),w=f.length
      const [door]=entryOffsets(f,building.entrances)
      f.panel(w/2,bottom,w,top-bottom,0,ivory,b.stucco)
      f.panel(w/2,bottom,w,y+.54-bottom,.012,0x737674)
      f.box(w/2,top-.15,w,.16,.13,.17,0x979998)
      f.panel(w/2,top-.72,w,.16,.018,0x535755)
      for(let j=0;j<levels;j++){
        const sill=y+rise*j+(j?.95:.43),h=j?rise*.54:2.78
        const span=w-(j?1.12:.48),cols=Math.round(span/2.55),pitch=span/cols
        f.panel(w/2,sill-.08,span,h+.16,.028,blue)
        for(let k=0;k<cols;k++){
          const u=(w-span)/2+pitch*(k+.5)
          if(!j&&door!==undefined&&Math.abs(u-door)<6+pitch/2)continue
          f.pane(u,sill,pitch-.17,h,.044,1+3*((edge+j+k)%4),0xa2b8c8)
          if(lod===2)continue
          f.panel(u,sill+h*.76,pitch-.12,.058,.065,metal)
          if(!lod)for(const t of [-1,1])f.box(u+t*pitch*.18,sill,.052,h,.085,.05,metal)
        }
        if(lod<2)f.box(w/2,sill-.11,span+.13,.08,.14,.16,0xadaea5)
      }
      if(door!==undefined)lobby(f,door,elevation(f.x+f.u*door,f.z+f.v*door),lod)
    }
    return true
  }
}]]}
