import {Face} from '../masonry.ts'
import {ridgedRoof} from '../roofline.ts'
import {roofRows} from './kosmos.ts'
import type {BuildingHooks,Place} from './place.ts'

// Wayback 11351. Edge numbers follow the unmodified city ring.
function ridge(roofTint:number,edge:0|1,cross=false):BuildingHooks{
  return {roofTint,facade({building:{p},b,top}){
    const f=new Face(p[edge+1],p[edge],b)
    const end=new Face(p[edge+2],p[edge+1],b)
    ridgedRoof(f,top,end.length,top+(cross?2.5:1.85),cross?6:0,roofTint)
    if(cross){
      // Four transverse hips break both slopes of the red roof.
      const span=f.length/4
      for(let i=0;i<4;i++){
        const x=i*span
        const side=new Face([end.x+x*f.u,end.z+x*f.v],[f.x+x*f.u,f.z+x*f.v],b)
        ridgedRoof(side,top,span,top+2.25,4,roofTint,roofTint,0)
      }
    }
    return false
  }}
}

// The pairs follow the visible eave, not the displaced ground outline.
// Repairs are flat patches measured from the start of the original edge.
type Patch=[edge:number,start:number,end:number,inset:number,depth:number,color:number]
function cover(roofTint:number,row?:[edge:number,pairs:number,pitched?:boolean],...patches:Patch[]):BuildingHooks{
  return {roofTint,facade({building:{p},b,top,lod}){
    const face=(edge:number)=>new Face(p[(edge+1)%p.length],p[edge],b)
    if(row){
      const [edge,count,pitched]=row,f=face(edge)
      if(pitched)ridgedRoof(f,top,face((edge+1)%4).length,top+1.85,0,roofTint)
      const h=pitched?2.2:1.3
      for(let j=0;j<count;j++)for(const offset of [-1.15,1.15]){
        const x=(j+.5)*f.length/count+offset
        f.box(x,top,.95,h,-2.2,1.45,0x8c7c70,true)
        if(lod<2)f.box(x,top+h,1.14,.14,-2.1,1.65,0x49464a,true)
      }
    }
    for(const [edge,start,end,inset,depth,color] of patches){
      const f=face(edge),x=f.length*(1-end),r=f.length*(1-start),y=top+.06
      f.poly([x,y,-inset],[r,y,-inset],[r,y,-inset-depth],[x,y,-inset-depth],color)
    }
    return false
  }}
}

export const place:Place={name:'kosmos-roofs',buildings:[
  [109442855,cover(0xdfdfd9,[3,8,true])],
  [109442861,cover(0x898687,[2,4],[0,.24,.37,.35,11,0x655f67])],
  [109442867,cover(0xd1cec1,[3,8,true])],
  [109442876,cover(0x767478,[3,8],[1,.29,.49,.35,10.9,0x806f67])],
  [109442931,cover(0xc8c6bc,[2,8,true])],
  [195056683,cover(0x999792,undefined,[0,.01,.48,.4,11.8,0x898d91],[6,.01,.35,.5,12,0x808188])],
  [195056684,cover(0x888a89,undefined,[6,.04,.86,3.9,.85,0x575658],[6,.03,.96,.4,3,0xa5a399])],
  [195056690,{roofTint:0x898887}],
  [195056694,ridge(0xb6a994,1)],
  [195056697,cover(0x797a7e,undefined,[1,.01,.23,.4,5,0x675759],[1,.5,.64,5.4,6,0x63565a])],
  [195056700,cover(0x838185,undefined,[0,.01,.2,.4,5,0x65595c],[0,.81,.89,.4,5,0x695b5c])],
  [195056701,cover(0x898682,[1,4])],
  [195056702,cover(0x9c958a,[1,4])],
  [195056703,cover(0x7a7b80,undefined,[1,.63,.87,.4,10.6,0x68585a])],
  [195056771,{roofTint:0x838891}],
  [195056778,{roofTint:0x898985}],
  [195056785,{roofTint:0x847e79}],
  [195056790,ridge(0xb7afa0,0)],
  [195056798,{roofTint:0x818174}],
  [195056799,{roofTint:0x67686b}],
  [195056803,{roofTint:0x706967}],
  [195056806,ridge(0xe2e2db,0)],
  [195056810,{roofTint:0x848483}],
  [195056820,ridge(0xb5aea0,1)],
  [195056828,{roofTint:0x777e88}],
  [195056829,{roofTint:0x917b70}],
  [195056830,{roofTint:0x78777a}],
  [195056831,{roofTint:0x746e6b}],
  [195056835,ridge(0xb4a99b,0)],
  [195056839,cover(0xdddddb,[3,8,true])],
  [195056846,{roofTint:0x979896}],
  [195056849,cover(0x5f5255,undefined,[1,.51,.64,.3,10.4,0x83858b])],
  [195056852,cover(0xdedfdc,[0,4,true])],
  [195056861,{roofTint:0x787b80}],
  [273026106,cover(0x81868b,undefined,[0,.01,.57,.4,11.5,0xaaa79e],[6,.69,.99,.4,11.2,0x98948e])],
  [300754076,cover(0x858994,[3,4],[1,.49,.64,.4,11.1,0x9a9fa1])],
  [378537716,{...roofRows([3,2]),roofTint:0x857a72}],
  [378625041,ridge(0xc1383e,0,true)],
  [1115078007,cover(0x959696,undefined,[0,.4,.59,5,.85,0x605955],[14,.13,.65,6,1,0x635b55],[10,.31,.52,5,.95,0x615957])],
  [1548299899,{roofTint:0x777f8a}]
]}
