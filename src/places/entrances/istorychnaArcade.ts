import type {Area,Point} from '../../types.ts'
import type {EntrancePlace} from '../place.ts'

export const arcade=311086509
// From the south end of the street face. The August 2016 views show both
// drives. Their centres follow the yard lanes, widths and bay pitch estimated.
export const drives=[27,90.7],half=3.35,porch=2.45,pier=.56,depth=13.06
export const height=5.1,lintel=1.04

export function plan(p:Point[]){
  const [x,z]=p[2],dx=p[1][0]-x,dz=p[1][1]-z,length=Math.hypot(dx,dz)
  const u=dx/length,v=dz/length
  const at=(s:number,d:number):Point=>[x+u*s+v*d,z+v*s-u*d]
  const bays:[number,number][]=[],posts:number[]=[]
  function row(a:number,b:number,n:number){
    const step=(b-a)/n
    for(let i=0;i<n;i++){
      bays.push([a+i*step+pier/2,a+(i+1)*step-pier/2])
      posts.push(a+i*step)
    }
    posts.push(b)
  }
  row(pier/2,drives[0]-half-pier/2,4)
  row(drives[0]+half+pier/2,drives[1]-half-pier/2,9)
  row(drives[1]+half+pier/2,length-pier/2,6)
  return {at,bays,posts,length,u,v,x,z}
}

export function paving(p:Point[]):Area[]{
  const {at,length}=plan(p)
  const strip=(id:number,l:number,r:number,a:number,b:number):Area=>({
    id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:[at(l,a),at(r,a),at(r,b),at(l,b)]
  })
  return [strip(-arcade,0,length,-4,porch),...drives.map((s,i)=>strip(-arcade*10-i,s-2.4,s+2.4,-16,18.5))]
}

export const place:EntrancePlace={name:'istorychna-arcade',interiors:[[arcade,({p,levels,height:h},grade)=>{
  if(p.length!==4||levels!==1||h!==height)return
  const {posts,length,x,z,u,v}=plan(p)
  const floor=p.reduce((sum,q)=>sum+grade(...q)/p.length,0),roof=floor+height+.66-lintel
  return {
    floor:()=>undefined,
    ceiling(X,Z){
      const s=(X-x)*u+(Z-z)*v,d=(X-x)*v-(Z-z)*u
      if(s>=0&&s<=length&&d>=0&&d<=depth)return roof
    },
    blocked(X,Z,r,level){
      if(level!==undefined&&level>=roof)return
      const s=(X-x)*u+(Z-z)*v,d=(X-x)*v-(Z-z)*u
      if(s< -r||s>length+r||d< -r||d>depth+r)return
      if(Math.abs(s-drives[0])<=half-r||Math.abs(s-drives[1])<=half-r)return false
      if(d+r>=porch)return true
      if(d-r>pier)return false
      for(const post of posts)if(Math.abs(s-post)<pier/2+r)return true
      return false
    }
  }
}]]}
