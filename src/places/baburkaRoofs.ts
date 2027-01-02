import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// Wayback 11351, see docs/places/baburka.md. The image edges refer to
// building.p, before winding normalization. These footprints run clockwise
// on the map (+z down), so reverse the edge to put negative depth inside.
function row(roofTint:number,edge:number,count:number,centred=false):BuildingHooks{
  return {roofTint,facade({building:{p},top,b}){
    const a=p[edge],f=new Face(p[(edge+1)%4],a,b)
    const opposite=p[(edge+3)%4]
    const width=Math.abs((opposite[0]-a[0])*f.v-(opposite[1]-a[1])*f.u)
    const depth=centred?width/2:3.55
    for(let i=0;i<count;i++){
      const x=f.length*(i+.5)/count
      f.box(x,top,4.6,2.15,2-depth,4,0xb3afa5,true)
      f.box(x,top+2.15,4.9,.2,2.15-depth,4.3,0x807e79,true)
    }
    return false
  }}
}

const grey=0x787a7c,light=0x909294,warm=0x746965
export const place:Place={
  name:'baburka-roofs',
  buildings:[
    [198124897,row(warm,1,4)],
    [1541094822,{roofTint:grey}],
    [1541094821,{roofTint:0x777273}],
    [200241897,row(grey,3,4)],
    [200241938,row(light,2,4)],
    [200241839,row(grey,1,2)],
    [112260625,{roofTint:grey}],
    [112313140,{roofTint:grey}],
    [200241898,row(grey,2,4)],
    [112313145,{roofTint:grey}],
    [200241778,{roofTint:grey}],
    [51014135,row(grey,0,2)],
    [1454783520,row(light,1,4)],
    [51014132,row(grey,1,2)],
    [51014148,row(grey,0,2,true)],
    [99860863,row(light,2,4)],
    [51014154,row(0x965f50,0,2,true)],
    [99860875,row(grey,1,4)],
    [200241812,row(warm,0,5)],
    [51014123,row(light,1,3,true)]
  ]
}
