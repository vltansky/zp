import type {Building,Point,Elevation} from './types.ts'

export const palaceId=91234451
export const atriumRadius=5.55
export const podium=14.7,storey=3.53
const top=podium+13*storey

// Long axis fitted to the parallel walls on Shevchenka. Positive depth
// faces the lake. The round entrance faces the boulevard on the other side.
const angle=Math.atan2(29.16,34.86),u=Math.cos(angle),v=Math.sin(angle)
export const palacePoint=(s:number,d:number):Point=>[-614.14+s*u-d*v,1231.33+s*v+d*u]
const door=palacePoint(0,-7.95)
export const atriumPoint=(a:number,r:number)=>palacePoint(-r*Math.sin(a),-7.95-r*Math.cos(a))
export const apron=[palacePoint(-44,-6),palacePoint(42,-6),palacePoint(39,-18.6),
  palacePoint(16,-20.5),palacePoint(-14,-20.5),palacePoint(-40,-18.6)]
export const steps=[7.31,6.93,6.54]
export const fixtures=[-1,1].flatMap(sign=>[
  {p:atriumPoint(.322*sign,6.04),radius:.146,pot:false},
  {p:atriumPoint(.862*sign,6.04),radius:.146,pot:false},
  {p:atriumPoint(.51*sign,6.08),radius:.38,pot:true},
  {p:atriumPoint(1.065*sign,6.08),radius:.38,pot:true}
])

// Use identical radii in the walking surface and the granite arcs. The
// front landing clears the slight upward grade towards the street.
export function palaceGrade(x:number,z:number,height:Elevation,y:number){
  const dx=x-door[0],dz=z-door[1]
  if(Math.abs(dx)>7.32||Math.abs(dz)>7.32||dx*v-dz*u<0)return y
  const r=Math.hypot(dx,dz)
  const n=r<=steps[2]?3:r<=steps[1]?2:r<=steps[0]?1:0
  return n?Math.max(y,height(...atriumPoint(0,steps[0]))+.12*n):y
}
export const palaceDoor=(x:number,z:number,r:number)=>
  (x-door[0])**2+(z-door[1])**2<(atriumRadius+r)**2||
  fixtures.some(({p,radius})=>(x-p[0])**2+(z-p[1])**2<(radius+r)**2)

type Kind='podium'|'tower'|'wing'|'bridge'|'penthouse'|'crown'
type Part={kind:Kind;ring:Point[];low:number;high:number;floors:number;tint:number}

// Proportions above the podium are photo estimates. Keep a single set of
// footprints for the distant silhouette, walkable streets and night lights.
export const wingEnd=(index:number,ring:Point[])=>index===0||index===ring.length-2

export function palaceParts(b:Building){
  const parts:Part[]=[]
  const rect=(x:number,w:number,depth:number):Point[]=>[
    palacePoint(x-w/2,depth),palacePoint(x+w/2,depth),
    palacePoint(x+w/2,-depth),palacePoint(x-w/2,-depth)]
  const part=(kind:Kind,ring:Point[],low:number,high:number,floors:number,tint:number)=>
    parts.push({kind,ring,low,high,floors,tint})
  part('podium',b.p.slice().reverse(),0,podium,3,0xd5d5ce)
  for(const sign of [-1,1]){
    const x=sign*21.4
    part('tower',rect(x,21.4,8.35),podium,top,13,0x294361)
    // The two outer returns stop three storeys below the glass.
    // The lake and boulevard each see a white panel before the curved glazing.
    const wing:Point[]=[palacePoint(sign*31.95,7.94)]
    for(let i=0;i<=12;i++){
      const a=Math.PI*i/12
      wing.push(palacePoint(sign*(37.58+4.82*Math.sin(a)),7.94*Math.cos(a)))
    }
    wing.push(palacePoint(sign*31.95,-7.94))
    part('wing',sign===1?wing:wing.reverse(),podium,podium+10*storey,10,0xe8e6dd)
    part('penthouse',rect(x,18.3,7.24),top,top+3.4,1,0x556577)
    part('crown',rect(x,15.5,6.54),top+3.4,top+9.25,0,0x595969)
  }
  part('bridge',rect(0,21.55,4.35),top-7.42,top-1.1,1,0x354e67)
  return parts
}
