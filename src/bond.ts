import type {Building} from './types.ts'

export function precast(b:Pick<Building,'type'|'material'|'levels'>){
  return b.type==='apartments'&&b.material==='concrete'&&b.levels===9
}

export function stairBands(rise:number):[[number,number],[number,number]]{
  return [[rise*.171,rise*.279],[rise*.557,rise*.254]]
}

type Course=[first:number,across:number,bottom:number,top:number,kind:1|2|3|4]
export class Bond{
  private walls:Course[]=[]

  // Positions count vertices, not indices. Only the four original wall
  // corners receive coordinates; returns and later trim keep mode zero.
  panels(first:number,bays:number,levels:number,rise:number,base:number,tiles:boolean,single=tiles){
    this.walls.push([first,bays/(single?1:2),(base-.268)/rise,levels+(.66-.268)/rise,tiles?2:1])
  }
  ashlar(first:number,width:number,height:number){
    this.walls.push([first,width/.819,0,height/.392,3])
  }
  // Continuous grooves about half a metre apart, without upright joints.
  courses(first:number,width:number,height:number){
    this.walls.push([first,width/.96,0,Math.round(height/.48),4])
  }
  pack(count:number){
    const out=new Float32Array(4*count)
    for(const [first,span,start,end,mode] of this.walls){
      out.set([0,start,mode,span,span,start,mode,span,span,end,mode,span,0,end,mode,span],first*4)
    }
    return out
  }
}
