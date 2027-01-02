import {Face} from '../../masonry.ts'
import type {BuildingHooks} from '../place.ts'

// 124-87-107. Index the original OSM edges, as upperBay does. The plans
// are rotated and some parapets have been simplified by the mapper.
// Keep the ground floor, all doors, and unconfirmed returns procedural.
function loggias(vertices:number,wide:number,corners:number[]):BuildingHooks{
  const stacks=[wide,...corners]
  return {
    upperBay:edge=>stacks.includes(edge),
    facade({b,building:{p},y,top,lod,tint}){
      if(p.length!==vertices)return false
      const rise=(top-y-.66)/14
      for(const i of stacks){
        const f=new Face(p[(i+1)%vertices],p[i],b),w=f.length
        const paired=i===wide,width=paired?w-1.54:w*.59
        const x=paired?w/2:w-width/2-.12
        // The narrow balcony turns the outside corner. One ordinary bay
        // remains beside that stack, behind the solid end of the slab.
        f.panel(x,y+rise,width,13*rise,.05,0x433d39)
        f.panel(x,top-.69,width,.68,.066,tint,b.brick)
        for(let j=1;j<14;j++){
          const v=y+j*rise,paint=[0xc4beb1,0xaea99b,0xc9c3b4][(j+i)%3]
          f.panel(x,v,width,1.06,.33,paint)
          if(!paired)f.pane((w-width)/2,v+.89,1.32,1.49,.046,4,0xc4bfb3)
          if(lod===2)continue
          f.box(x,v-.06,width+.14,.17,.42,.45,0x847e73)
          const bays=paired?2:1
          for(let k=0;k<bays;k++){
            const span=width/bays,u=x+(k-(bays-1)/2)*span
            f.pane(u,v+1.08,span-.18,rise-1.22,.083,5,0x869090)
            if(!lod)for(let n=1;n<5;n++)f.panel(u+span*(n/5-.5),v+1.06,.046,rise-1.19,.118,paint)
          }
          if(paired)f.panel(x,v+.11,.14,rise-.17,.35,0x918a80)
          if(!lod)f.box(x,v+1.04,width,.06,.38,.1,0x56514d)
        }
      }
      return false
    }
  }
}

export const kosmosTowers=[
  [195056856,loggias(16,4,[0,2,7])], // Mahara 8 / Paramonova 2
  [195056853,loggias(16,4,[0,2,7])],
  [195056748,loggias(16,10,[6,8,13])], // Sytova 13-B
  [195056705,loggias(14,10,[6,8])],
  [195056692,loggias(20,10,[6,8])],
  [195056808,loggias(16,5,[1,3,8])],
  // The two short steps before the outer corner split the return.
  // The paired wall faces the opposite way from edge 5.
  [195056812,loggias(20,19,[15,17,2])]
] as const

// The same 124-87-107 on the right bank. Register with Baburka, keeping
// Serhiienka's split parapet (edges 10 and 12) procedural.
export const baburkaTowers=[
  [102808891,loggias(16,13,[9,11,0])],
  [200241834,loggias(20,16,[8,19])],
  [200241861,loggias(17,16,[12,14,2])]
] as const
