import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

const concrete=0xd9d7ce,frame=0xbfc3c1,blue=0x355788
function midpoint(a:Point,b:Point):Point{return [(a[0]+b[0])/2,(a[1]+b[1])/2]}

export const place:Place={name:'zaporizhstal-arena',buildings:[[114432043,{
  shell:({building:{p},b,y,bottom,lod,elevation})=>{
    // Southwest street wall runs from the western corner towards the south.
    const [west,north,east,south]=p
    const lip=y+14.4,valley=y+9.8,sill=y+1.3
    const front=midpoint(west,south),rear=midpoint(north,east)
    for(const [a,c] of [[west,north],[south,east]]){
      const roof=a===west?[a,front,rear,c]:[front,a,c,rear]
      for(const pt of roof)b.plain.vertex(pt[0],pt===a||pt===c?lip:valley,pt[1],0x66666a,0,0)
      b.plain.quad()
    }
    for(const [a,c] of [[west,south],[east,north],[north,west],[south,east]]){
      const f=new Face(a,c,b),w=f.length,mid=w/2
      const long=w>100,street=a===west
      const height=(x:number)=>long?valley+(lip-valley)*Math.abs(x-mid)/mid:lip
      const base=street?sill:y+4.8
      f.panel(mid,bottom,w,base-bottom,0,concrete,b.stucco)
      f.panel(mid,bottom,w,sill-bottom,.02,blue)
      const bays=long?44:24,step=w/bays
      for(let i=0;i<bays;i++){
        const l=i*step,r=l+step,h=height(l),k=height(r)
        const tint=[0x445866,0x405361,0x495d69,0x465766][i%4]
        f.poly([l,base,0],[r,base,0],[r,k-.95,0],[l,h-.95,0],tint)
        f.poly([l,h-.95,0],[r,k-.95,0],[r,k,0],[l,h,0],concrete)
        if(lod<2||i%2===0)f.panel(l+.065,base,.13,h-base-.95,.045,frame)
        if(!lod)f.panel(l+step/2,base,.055,(h+k)/2-base-.95,.035,frame)
        if(lod<2||street){
          for(let t=base+1.14;t<Math.min(h,k)-.97;t+=lod===2?2.28:1.14){
            f.panel(l+step/2,t,step,.075,.026,frame)
          }
        }
      }
      for(const x of [.44,w-.44])f.box(x,sill,.88,lip-sill,.12,.14,concrete)
      if(!street)continue
      const entry=mid+16,sign=entry+14
      const grade=elevation(f.x+entry*f.u,f.z+entry*f.v)
      f.panel(entry,grade,9,2.7,.06,0x222e38)
      for(let i=-3;i<=3;i++)f.panel(entry+i*1.48,grade,.095,2.7,.09,frame)
      f.box(entry,grade+2.7,11,.34,.85,.88,concrete)
      f.box(sign,y+3.5,16,6.3,.33,.36,concrete)
      if(lod<2){
        f.text('ВАТ «ЗАПОРІЖСТАЛЬ»',sign,y+7,1.23,.36,0x6e3034)
        f.panel(sign,y+6.7,12,.13,.37,0x79362f)
        f.text('СПОРТИВНИЙ КЛУБ',sign-2,y+5.65,.83,.36,0x834841)
      }
    }
    return true
  },
}]]}
