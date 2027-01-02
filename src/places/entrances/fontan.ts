import type {Point} from '../../types.ts'
import type {EntrancePlace} from '../place.ts'
import {hall} from '../scenery/fontan.ts'

// The western window and the café share a roof. Both August views show
// the yard through the gap. Project the jambs onto the skewed rear edge.
export function arcade(p:Point[]){
  const [a,b]=p[0],[x,z]=p[1],[c,d]=p[8],[e,f]=p[9]
  const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
  const s=(X:number,Z:number)=>(X-x)*u+(Z-z)*v
  const depth=(X:number,Z:number)=>(X-x)*v-(Z-z)*u
  const front=(t:number):Point=>[x+t*u,z+t*v]
  const rear=(t:number):Point=>{
    const k=(t-s(e,f))/(s(c,d)-s(e,f))
    return [e+k*(c-e),f+k*(d-f)]
  }
  const l=.34,r=3.47
  const back=(t:number)=>{
    const [X,Z]=rear(t)
    return Math.hypot(X-e,Z-f)
  }
  return {l,r,s,depth,back,corners:[front(l),rear(l),rear(r),front(r)]}
}

export const soffit=1.06
export const place:EntrancePlace={name:'fontan',interiors:[[hall,({p,height,levels},grade)=>{
  if(p.length!==10||height==null||levels!==1)return
  const {l,r,s,depth,corners}=arcade(p)
  const floor=p.reduce((sum,q)=>sum+grade(...q)/p.length,0)
  const ceiling=floor+height+.66-soffit
  return {
    shelters:[{corners,floor,roof:ceiling}],
    floor:()=>undefined,
    ceiling(x,z){
      const u=(s(x,z)-l)/(r-l),d=depth(x,z)
      if(u>=0&&u<=1&&d>=0&&d<=depth(...corners[1])*(1-u)+depth(...corners[2])*u)return ceiling
    },
    blocked(x,z,radius){
      if(radius>.7||depth(x,z)<-1||depth(x,z)>8)return
      const t=s(x,z)
      if(t>=l+radius&&t<=r-radius)return false
    }
  }
}]]}
