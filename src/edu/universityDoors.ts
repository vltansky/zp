import type {Face} from '../masonry.ts'
import type {Lod} from '../streamPolicy.ts'

// Period names from the campus inventory. Accent colours and metalwork
// are estimates, independent of the mapped entrance and stair dimensions.
export const universityDoors=new Map([
  [60905800,{title:'ЗНТУ  КОРПУС №2',tone:0x714839}],
  [60905904,{title:'СПОРТКОМПЛЕКС ЗНУ',tone:0x265f72}],
  [353802201,{title:'КЛАСИЧНИЙ ПРИВАТНИЙ УНІВЕРСИТЕТ',tone:0x623644}],
  [354865179,{title:'ЗДМУ',tone:0x173f78}]
])

export function universityTrim(f:Face,x:number,out:number,sill:number,lip:number,cw:number,from:number,top:number,tone:number,lod:Lod){
  const head=sill+3.05
  f.box(x,head,cw+.08,.31,lip+.045,.085,tone)
  f.box(x,head+.31,cw+.14,.06,lip+.07,.15,0xdbd3c0)
  for(const side of [-1,1]){
    f.box(x+side*1.29,sill,.57,2.92,out+.019,.06,tone)
    f.box(x+side*1.29,sill+.27,.44,2.39,out+.024,.03,0x444e54)
    if(top-from>1)f.box(x+side*1.32,from-.09,.18,top-from-.58,out+.16,.22,tone)
  }
  if(lod===2)return
  for(const side of [-1,1]){
    f.box(x+side*.48,sill,.055,2.24,out+.08,.07,0xd8cfbc)
    f.box(x+side*.095,sill+.83,.035,.49,out+.155,.082,0xb69c62)
    f.box(x+side*.41,from,.06,Math.max(.05,top-from-.9),out+.09,.07,0xe0dcca)
  }
  for(const t of [-.5,-.17,.17,.5]){
    const u=x+t*(cw-.5)
    f.box(u,sill,.55,.42,lip-.07,.56,0x827971)
    f.box(u,head-.22,.61,.22,lip-.045,.61,0xd9d3c8)
    if(!lod){
      f.box(u,sill+.42,.58,.066,lip-.055,.59,0xaca89e)
      f.box(u,sill+.58,.25,2.08,lip-.11,.04,0xd0c9ba)
    }
  }
}
