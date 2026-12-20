import {rows} from '../../passageRows.ts'
import type {Building,Elevation} from '../../types.ts'
import type {EntrancePlace,Interior} from '../place.ts'

// All dimensions in the frame of the right door, positive depth into the café.
// The two arched axes constrain the dining room. Stair pitch and rear wall
// are estimates from the successor's landing and the height of the doorway.
export const hall={left:-1.7,right:5.25,back:8.45,upper:2.88,roof:6.1,
  stair:-.74,half:.81,start:1.55,count:16,run:.29,door:.79,bar:5.28}
export const end=hall.start+hall.run*hall.count
export const tables=[
  {x:2.06,d:1.06,w:3.42,n:5},
  {x:4.51,d:4.35,w:1.12,n:2},
  {x:3.88,d:7.35,w:1.48,n:2}
]
export const football={x:2.42,d:1.8,width:.78,length:1.42,rod:1.36}
export const nook={x:2.69,d:3.92,w:.8,n:1}

function plan(b:Building,height:Elevation):Interior|undefined{
  const axes=rows.get(b)
  if(axes?.length!==2)return
  const [a,c]=axes,dx=c.x-a.x,dz=c.z-a.z,len=Math.hypot(dx,dz),u=dx/len,v=dz/len
  const offset=len/2+(len-5.81)/20
  const x0=a.x+u*offset,z0=a.z+v*offset
  const base=height(x0-v*.96,z0+u*.96)+.227
  const {left,right,back,upper,stair,half,start,count,run,door,bar}=hall
  const along=(x:number,z:number)=>(x-x0)*u+(z-z0)*v
  const depth=(x:number,z:number)=>(x-x0)*v-(z-z0)*u
  const flight=(s:number,d:number)=>Math.abs(s-stair)<half&&d>=start&&d<end
  const high=(y=base)=>y>base+upper-.62
  return {
    floor(x,z,previous){
      if(Math.abs(x-x0)>11||Math.abs(z-z0)>11)return
      const s=along(x,z),d=depth(x,z)
      if(d<0)return d>=-1.13&&Math.abs(s)<1.04?base:undefined
      if(s<left||s>right||d>back)return
      if(flight(s,d))return base+upper*Math.min(1,(d-start)/run/count)
      return base+(high(previous)?upper:0)
    },
    ceiling(x,z,y){
      const s=along(x,z),d=depth(x,z)
      if(s<left||s>right||d<0||d>back)return
      return base+(high(y)||flight(s,d)?hall.roof:upper-.16)
    },
    blocked(x,z,r,y){
      const s=along(x,z),d=depth(x,z)
      // Only the two folded door leaves project beyond the façade.
      // The terrace aisle continues behind the tables on either side.
      if(d< -r)return d>=-1.18-r&&Math.abs(Math.abs(s)-.762)<.05+r?true:undefined
      if(s<left||s>right||d>back)return
      if(r>=door||s<left+r||s>right-r||d>back-r)return true
      const up=high(y)
      if(d<r+.12&&(up||Math.abs(s)>door-r))return true
      const hit=(x:number,z:number,w:number,l:number)=>Math.hypot(Math.max(0,Math.abs(s-x)-w/2),Math.max(0,Math.abs(d-z)-l/2))<r
      if(hit(stair+half,(start+end)/2,.105,end-start))return true
      if(up&&hit(stair,start,half*2,.1))return true
      if(flight(s,d))return s<stair-half+r
      if(up)return tables.some(t=>hit(t.x,t.d,t.w,1.68))
      if(hit(football.x,football.d,football.rod,football.length))return true
      return d>bar-r||s>3.3-r||hit(nook.x,nook.d,nook.w,1.68)
    }
  }
}
export const place:EntrancePlace={name:'dumka',interiors:[[680080215,plan]]}
