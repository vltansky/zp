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

export const place:Place={name:'kosmos-roofs',buildings:[
  [195056690,{roofTint:0x898887}],
  [195056694,ridge(0xb6a994,1)],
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
  [195056846,{roofTint:0x979896}],
  [378537716,{...roofRows([3,2]),roofTint:0x857a72}],
  [378625041,ridge(0xc1383e,0,true)]
]}
