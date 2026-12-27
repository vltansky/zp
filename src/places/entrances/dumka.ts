import {rows} from '../../passageRows.ts'
import type {Building,Elevation,Point} from '../../types.ts'
import type {EntrancePlace,Interior} from '../place.ts'

// All dimensions in the frame of the right door, positive depth into the café.
// The remembered route fixes the turns, not their dimensions. Depth
// decreases up the flight as it returns to the two street arches.
export const hall={left:-1.7,right:5.25,back:8.45,rear:13.728,upper:2.88,roof:6.1,
  stair:4.44,half:.81,start:7.00,count:16,run:.29,door:.79,bar:2.02,turn:3.68}
// A player remembers a small room with one long table for private parties
// beside the stairs upstairs (issue #210). Its size and door are estimates,
// kept clear of the driveway under the right arch.
export const party={left:5.37,right:10.1,front:.16,back:6.7,door:1.63,half:.55}
export const banquet={x:7.86,d:3.45,w:1.08,l:3.3,seats:5}
export const end=hall.start-hall.run*hall.count
export const bays=[0,2.52],boothWidth=1.12,boothDepth=.94
export const tables=[
  {x:-.76,d:4.35,w:1.12,n:2},
  {x:1.6,d:7.35,w:1.48,n:2}
]
export const seats=[
  {x:-.49,d:4.83,w:1.9,n:3},
  {x:-.49,d:7.36,w:1.9,n:3},
  {x:1.35,d:7.36,w:.97,n:1},
  {x:-.49,d:9.84,w:1.52,n:2},
  {x:4.16,d:9.84,w:1.48,n:2},
  {x:-.49,d:12.58,w:1.9,n:3},
  {x:4.03,d:12.58,w:1.9,n:3}
]
export const divider={x:.07,d:hall.back,w:3.54,l:.16}
export const partitions=[
  {x:(hall.left-.92)/2,d:hall.turn/2,w:-.92-hall.left,l:hall.turn},
  {x:0,d:hall.turn,w:1.94,l:.15},
  {x:2.79,d:hall.bar/2,w:3.76,l:hall.bar},
  divider
]

function plan(b:Building,height:Elevation):Interior|undefined{
  const axes=rows.get(b)
  if(axes?.length!==2)return
  const [a,c]=axes,dx=c.x-a.x,dz=c.z-a.z,len=Math.hypot(dx,dz),u=dx/len,v=dz/len
  const offset=len/2+(len-5.81)/20
  const x0=a.x+u*offset,z0=a.z+v*offset
  const base=height(x0-v*.96,z0+u*.96)+.227
  const {left,right,back,rear,upper,stair,half,start,count,run,door}=hall
  const along=(x:number,z:number)=>(x-x0)*u+(z-z0)*v
  const depth=(x:number,z:number)=>(x-x0)*v-(z-z0)*u
  const flight=(s:number,d:number)=>Math.abs(s-stair)<half&&d<=start&&d>end
  const high=(y=base)=>y>base+upper-.62
  // Only the lower floor continues behind the stairs. A conservative
  // radius keeps the far corners inside the fast ground lookup.
  const radius=Math.hypot(rear,right)
  const inParty=(s:number,d:number)=>s<party.right&&d>party.front&&d<party.back
  const limit=(y?:number)=>high(y)?back:rear
  const point=(s:number,d:number):Point=>[x0+s*u+d*v,z0+s*v-d*u]
  const corners=(l:number,r:number,a:number,b:number)=>[point(l,a),point(r,a),point(r,b),point(l,b)]
  return {
    shelters:[
      {corners:corners(left,right,0,back),floor:base,roof:base+hall.roof},
      {corners:corners(left,right,back,rear),floor:base,roof:base+upper},
      {corners:corners(right,party.right,party.front,party.back),floor:base+upper,roof:base+hall.roof}
    ],
    floor(x,z,previous){
      if(Math.abs(x-x0)>radius||Math.abs(z-z0)>radius)return
      const s=along(x,z),d=depth(x,z)
      if(d<0)return d>=-1.13&&Math.abs(s)<1.04?base:undefined
      if(s>right&&high(previous)&&inParty(s,d))return base+upper
      if(s<left||s>right||d>limit(previous))return
      if(flight(s,d))return base+upper*Math.min(1,(start-d)/run/count)
      return base+(high(previous)?upper:0)
    },
    ceiling(x,z,y){
      const s=along(x,z),d=depth(x,z)
      if(s>right&&high(y)&&inParty(s,d))return base+hall.roof
      if(s<left||s>right||d<0||d>limit(y))return
      return base+(high(y)||flight(s,d)?hall.roof:upper-.16)
    },
    blocked(x,z,r,y){
      const s=along(x,z),d=depth(x,z)
      // Only the two folded door leaves project beyond the façade.
      // The terrace aisle continues behind the tables on either side.
      if(d< -r)return d>=-1.18-r&&Math.abs(Math.abs(s)-.762)<.05+r?true:undefined
      if(s>right-r&&high(y)){
        // Through the doorway, then the walls, the long table and its chairs.
        if(s<party.left+r&&Math.abs(d-party.door)<party.half-r)return false
        if(s>right){
          if(!inParty(s,d))return
          const {x,d:c,w,l}=banquet
          return s<party.left+r||s>party.right-r||d<party.front+r||d>party.back-r||
            Math.hypot(Math.max(0,Math.abs(s-x)-w/2-.42),Math.max(0,Math.abs(d-c)-l/2-.42))<r
        }
      }
      if(s<left||s>right||d>limit(y))return
      if(r>=door||s<left+r||s>right-r||d>limit(y)-r)return true
      const up=high(y)
      if(d<r+.12&&(up||Math.abs(s)>door-r))return true
      const hit=(x:number,z:number,w:number,l:number)=>Math.hypot(Math.max(0,Math.abs(s-x)-w/2),Math.max(0,Math.abs(d-z)-l/2))<r
      if(hit(stair-half,(start+end)/2,.13,start-end))return true
      if(up&&hit(stair,start,half*2,.1))return true
      if(flight(s,d))return false
      if(up)return bays.some(x=>hit(x,boothDepth,1.8,boothWidth))||tables.some(t=>hit(t.x,t.d,t.w,1.68))
      return partitions.some(p=>hit(p.x,p.d,p.w,p.l))||seats.some(t=>hit(t.x,t.d,t.w,1.68))
    }
  }
}
export const place:EntrancePlace={name:'dumka',interiors:[[680080215,plan]]}
