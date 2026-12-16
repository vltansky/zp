import type {Face} from './masonry.ts'
import type {Point} from './types.ts'

type Sheet=[first:number,width:number,height:number,pitch:number]
export class Sheets{
  private rows:Sheet[]=[]
  add(first:number,width:number,height:number,pitch:number){
    this.rows.push([first,Math.round(width*1000),Math.round(height*1000),Math.round(pitch*1000)])
  }
  pack(count:number){
    // Millimetres fit in signed shorts for a balcony. Ordinary steel
    // fixtures in the same draw have zero pitch and retain their shading.
    const values=new Int16Array(count*3)
    for(const [i,w,h,p] of this.rows){
      values.set([0,0,p,w,0,p,w,h,p,0,h,p],i*3)
    }
    return values
  }
}
export function sheet(f:Face,x:number,y:number,w:number,h:number,d:number,col:number,pitch:number,shade=.87){
  const steel=f.batches.steel
  steel.sheets!.add(steel.positions.length/3,w,h,pitch)
  f.panel(x,y,w,h,d,col,steel,1.69,shade)
}

// The right return runs from balcony to wall so the front of the glass
// faces the street on both ends, including clockwise and reversed rings.
export function sidePlane(f:Pick<Face,'x'|'z'|'u'|'v'>,at:number,depth:number,sign:number):[Point,Point]{
  const wall:Point=[f.x+at*f.u,f.z+at*f.v]
  const front:Point=[wall[0]-depth*f.v,wall[1]+depth*f.u]
  return sign>0?[front,wall]:[wall,front]
}

// The top return is a solid bar. Flat uprights below it share the same
// side plane as the enclosed type and add no material or draw call.
export function returnRail(side:Pick<Face,'panel'>,y:number,depth:number){
  side.panel(depth/2,y+.102,depth,.057,.013,0x444745)
  for(let i=0;i<5;i++)side.panel((i+.5)*depth/5,y,.026,.91,.008,0x353d3d)
}
