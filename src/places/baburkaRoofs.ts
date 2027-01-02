import {Face} from '../masonry.ts'
import {ridgedRoof} from '../roofline.ts'
import type {BuildingHooks,Place} from './place.ts'

// Wayback 11351, see docs/places/baburka.md. The image edges refer to
// building.p, before winding normalization. These footprints run clockwise
// on the map (+z down), so reverse the edge to put negative depth inside.
function row(roofTint:number,edge:number,count:number,centred=false,spacing?:[number,number]):BuildingHooks{
  return {roofTint,facade({building:{p},top,b}){
    const a=p[edge],f=new Face(p[(edge+1)%4],a,b)
    const opposite=p[(edge+3)%4]
    const width=Math.abs((opposite[0]-a[0])*f.v-(opposite[1]-a[1])*f.u)
    const depth=centred?width/2:3.55
    for(let i=0;i<count;i++){
      // Shared eight-bay building split into two unequal OSM polygons.
      const x=spacing?spacing[0]+i*spacing[1]:f.length*(i+.5)/count
      f.box(x,top,4.6,2.15,2-depth,4,0xb3afa5,true)
      f.box(x,top+2.15,4.9,.2,2.15-depth,4.3,0x807e79,true)
    }
    return false
  }}
}

const grey=0x787a7c,light=0x909294,warm=0x746965
// Fractions along and across the rotated image, measured from its top left.
type Patch=[left:number,right:number,near:number,far:number,colour:number]
function repaired(base:BuildingHooks,edge:number,...patches:Patch[]):BuildingHooks{
  return {...base,facade(ctx){
    const {building:{p},b,top}=ctx
    const f=new Face(p[edge],p[edge+1],b),[x,z]=p[(edge+3)%4]
    const width=(z-f.z)*f.u-(x-f.x)*f.v
    for(const [l,r,n,d,c] of patches){
      const a=l*f.length,bx=r*f.length,y=top+.045
      f.poly([a,y,d*width],[bx,y,d*width],[bx,y,n*width],[a,y,n*width],c)
    }
    return base.facade?.(ctx)??false
  }}
}

function school(hall:number,wings:number):BuildingHooks{
  return {roofTint:grey,facade({building:{p},b,top,cap}){
    // Both schools share a broad hall beyond a narrow link and four fingers.
    cap(b,[p[4],p[5],p[6],[p[6][0]+p[4][0]-p[5][0],p[6][1]+p[4][1]-p[5][1]]],top+.05,hall)
    for(const [a,end] of [[11,13],[15,17],[19,21],[23,22]]){
      const c=p[(a+1)%24],d=p[end],e=p[a]
      const base=a===23?e:c,other=a===23?c:e
      const corner=a===15||a===19?p[a-1]:[other[0]+d[0]-base[0],other[1]+d[1]-base[1]] as [number,number]
      cap(b,[base,other,corner,d],top+.04,wings)
    }
    return false
  }}
}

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
    [51014123,row(light,1,3,true)],
    [200241867,row(grey,2,4)],
    [99860882,{roofTint:light,facade({building:{p},top,b}){
      const f=new Face(p[3],p[0],b)
      for(const t of [.27,.73])f.box(t*f.length,top,2.3,1.1,5.1,2.7,0xb7b9b7,true)
      return false
    }}],
    [99860866,repaired({roofTint:0x605456},0,[.05,.28,.04,.48,grey],[.18,.4,.5,.96,grey],[.49,.64,.04,.96,grey])],
    [99860871,row(grey,0,4)],
    [310983687,repaired(row(grey,2,4,false,[12.1,24.3]),0,[.93,1,.02,.98,0x865f57])],
    [146238475,row(grey,1,3)],
    [99860861,repaired(row(light,0,4),0,[.01,.51,.02,.98,0x995d51])],
    [528866287,repaired(row(grey,2,4,false,[21.3,24.3]),0,[0,.77,.02,.98,0x865f57])],
    [99860858,row(0x64666e,0,4)],
    [99860868,repaired({roofTint:0x655759},1,[.1,.42,.51,.98,grey],[.75,.99,.06,.98,grey],[.27,.44,.04,.49,grey])],
    [310983696,repaired({roofTint:0x808991},1,[.495,.505,.02,.98,0x64686d])],
    [99860876,repaired(row(grey,1,4),1,[.16,.26,.04,.46,warm])],
    [99145203,{roofTint:0xd6d8d7,facade({building:{p},top,b,roof}){
      ridgedRoof(new Face(p[2],p[1],b),top,13.6,top+.85,0,roof,roof,0)
      return false
    }}],
    [99860864,row(grey,0,4)],
    [99858305,repaired({roofTint:grey},1,[.01,.5,.02,.98,0x946356])],
    [99858314,repaired({roofTint:0x615457},1,[.17,.32,.5,.97,grey],[.67,.73,.04,.5,grey])],
    [200241954,repaired({roofTint:light},1,[.03,.97,.91,.97,0xbcbdb9])],
    [6302546,{roofTint:grey,facade({building:{p},top,b}){
      const f=new Face(p[0],p[1],b)
      for(const x of [8.6,60.7])f.box(x,top,5,1,13.4,6.6,0x979a9b,true)
      f.poly([45,top+.05,6],[53,top+.05,6],[53,top+.05,2],[45,top+.05,2],warm)
      return false
    }}],
    [99857510,school(0x82836f,0x646971)],
    [99857507,school(0x8d5f55,0x685e5d)]
  ]
}
