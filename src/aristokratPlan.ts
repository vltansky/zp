import type {Point} from './types.ts'

// «Аристократ», бульв. Марії Примаченко (просп. Маяковського), 2-А, 2008-2024.
// A white Greek-revival pavilion at the head of the boulevard alley, facing
// Соборний and площа Маяковського. Two peristyle wings under one broken
// pediment flank a passage covered by a glazed barrel vault. The wing on the
// north-west is the glazed restaurant hall, the south-east wing is the open
// summer terrace. Proportions are scaled from three undated Telegraf photos
// (2026-01-19); see docs/prospect.md. Local s runs along the front from
// vertex 2 to vertex 1, t runs inward from the front towards the alley.
export const aristokratId=425071345
export const plan={
  width:15.08,depth:23.33,
  // Column centres across the front. Each wing has three columns in front
  // and a full line along both long sides.
  outer:.45,middle:2.3,inner:4.15,radius:.36,bays:9,
  // Heights above the reference ground at the middle of the front.
  shaft:5.55,capital:6,frieze:6.45,cornice:6.95,eaves:7.25,apex:9.3,
  // The glazed hall stands behind the north-west columns.
  hall:{from:1,to:3.6},
  // Two shallow round basins in front of the wings.
  basin:{t:-5,r:2.4},
}

export type Frame={x:number;z:number;ux:number;uz:number;nx:number;nz:number}
// The front runs along edge 2→1 of the outline and faces the avenue.
export function frame(p:readonly Point[]):Frame{
  const [x,z]=p[2],[x1,z1]=p[1],[x0,z0]=p[0]
  const l=Math.hypot(x1-x,z1-z),ux=(x1-x)/l,uz=(z1-z)/l
  // Inward normal, oriented towards the back wall.
  const side=Math.sign((x0-x)*-uz+(z0-z)*ux)||1
  return {x,z,ux,uz,nx:-uz*side,nz:ux*side}
}
export const world=(f:Frame,s:number,t:number):Point=>[f.x+s*f.ux+t*f.nx,f.z+s*f.uz+t*f.nz]
export const local=(f:Frame,x:number,z:number)=>{
  const dx=x-f.x,dz=z-f.z
  return {s:dx*f.ux+dz*f.uz,t:dx*f.nx+dz*f.nz}
}

const mirror=(s:number)=>plan.width-s
export function columns():[number,number][]{
  const {outer,middle,inner,depth,bays}=plan,out:[number,number][]=[]
  const rows=Array.from({length:bays+1},(_,k)=>outer+k*(depth-2*outer)/bays)
  for(const s of [outer,inner,mirror(inner),mirror(outer)])for(const t of rows)out.push([s,t])
  for(const s of [middle,mirror(middle)])for(const t of [rows[0],rows[bays]])out.push([s,t])
  return out
}
export const basins=():[number,number][]=>[[plan.middle,plan.basin.t],[mirror(plan.middle),plan.basin.t]]
// Sofas of the summer terrace along the open south-east wing.
export const sofa={half:.7,length:1.1}
export const sofas=():[number,number][]=>Array.from({length:4},(_,k)=>[plan.middle,3.2+k*5.2])
export const hall=()=>({l:mirror(plan.hall.to),r:mirror(plan.hall.from),t0:plan.hall.from,t1:plan.depth-plan.hall.from})

// Mapped outline 425071345, checked against city.json in qa/aristokrat.spec.ts.
export const outline:Point[]=[[1303.79,625.83],[1318.11,607.41],[1330.04,616.63],[1315.72,635.05]]
// Park furniture stays out of the arch, the colonnades and the basin forecourt.
export function aristokratForecourt(x:number,z:number){
  const {s,t}=local(frame(outline),x,z)
  return s>-1.5&&s<plan.width+1.5&&t>plan.basin.t-plan.basin.r-1.5&&t<plan.depth+1.5
}

// Walls of the glazed hall, every shaft, the terrace sofas and both basins.
// The passage and the open colonnade stay walkable.
export function aristokratBlocked(p:readonly Point[],x:number,z:number,r:number){
  const f=frame(p),{s,t}=local(f,x,z)
  if(s<-plan.basin.r-r-1||s>plan.width+plan.basin.r+r+1||t<plan.basin.t-plan.basin.r-r-1||t>plan.depth+r+1)return false
  const h=hall()
  if(s>h.l-r&&s<h.r+r&&t>h.t0-r&&t<h.t1+r)return true
  const near=([a,b]:[number,number],k:number)=>(s-a)**2+(t-b)**2<(k+r)**2
  if(sofas().some(([a,b])=>Math.abs(s-a)<sofa.half+r&&Math.abs(t-b)<sofa.length+r))return true
  return columns().some(c=>near(c,plan.radius+.06))||basins().some(c=>near(c,plan.basin.r))
}
