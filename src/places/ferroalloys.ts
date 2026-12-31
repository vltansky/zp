import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {skyline} from './scenery/ferroPlan.ts'

const pale=0xc0b9a8,edge=0x726d65,ink=0x46484b,metal=0x888581

function stack(f:Face,h:number){
  const n=12,m=f.length/2
  const point=(i:number,y:number,r:number):[number,number,number]=>{
    const a=2*Math.PI*i/n
    return [m+Math.sin(a)*r,y,-10+Math.cos(a)*r]
  }
  const band=(a:number,b:number,r:number,s:number,col:number)=>{
    for(let i=0;i<n;i++)f.poly(point(i,a,r),point(i+1,a,r),point(i+1,b,s),point(i,b,s),col)
  }
  band(h,h+29,2.45,1.84,metal)
  for(let i=0;i<5;i++){
    const y=h+3+i*6,r=2.7-i*.12
    band(y,y+.41,r,r,ink)
  }
  for(const s of [-1,1]){
    const x=m+8.8*s
    f.box(x,h,3.5,5.03,-1.6,3.5,metal,true)
    for(const offset of [4.36,5])f.box(x,h+offset,4.4,.24,-1.27,4.22,edge,true)
  }
}

const shell:BuildingHooks['shell']=({building,b,y,bottom,lod})=>{
  const {p}=building,h=y+building.height!
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,h-bottom,0,pale,b.stucco)
    f.box(m,h-.63,w+.4,.68,.23,.29,edge)
    if(i)continue
    f.box(m,h-.19,w,.19,0,24,metal)
    stack(f,h)
    const x=m-3.8,mid=h-6.66
    for(const [r,d,c] of [[3.39,.31,0xe6deca],[2.58,.36,0x938365],[1.98,.41,ink]]){
      f.poly([x-r,mid,d],[x,mid-r,d],[x+r,mid,d],[x,mid+r,d],c)
    }
    f.text('ЗАВОД',x-4.1,mid-3.55,1.16,.47,ink)
    f.text('ФЕРОСПЛАВІВ',x,mid-5.48,1.91,.47,ink)
    f.panel(m,mid-5.72,w,.11,.25,edge)
    if(lod<2)for(let j=1;j<13;j++)f.panel(j*2,y,.046,h-y-.6,.035,0x9f988d)
  }
  return true
}
export const place:Place={name:'ferroalloys',buildings:[[skyline,{shell}]]}
