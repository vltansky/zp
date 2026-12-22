import type {Building,Elevation} from './types.ts'

const riverKrut=164447514
export const krutRise=3.05

// The 2011–2014 views show three staggered blocks. The mapped height only
// describes the tallest. Split at the two opposing returns without altering
// the surveyed perimeter, since the collision index still owns one footprint.
export function krutSections(b:Building,height:Elevation){
  const p=b.p
  if(b.id!==riverKrut||b.number!=='78'||b.type!=='apartments'||b.levels!==20||b.height!=null||
    b.roof||p.length!==12||Math.hypot(p[0][0]+1014.15,p[0][1]-835.24)>.2||
    Math.hypot(p[7][0]+945.23,p[7][1]-819.76)>.2)return
  const plan=[
    {indices:[0,11,10,2,1],levels:14,tint:0xf5dfa0,depth:24.94,front:11},
    {indices:[2,10,9,8,3],levels:16,tint:0xf1dda1,depth:19.28,front:9},
    {indices:[3,8,7,6,5,4],levels:20,tint:0xe9dfd3,depth:26.43,front:7}
  ]
  const grades=p.map(q=>height(...q))
  const bottom=Math.min(...grades)-1.37
  return plan.map(({indices,levels,tint,depth,front})=>{
    const ring=indices.map(i=>p[i])
    const base=indices.reduce((s,i)=>s+grades[i],0)/indices.length
    const top=base+levels*krutRise+.66
    return {ring,indices,base,bottom,top,levels,tint,depth,front}
  })
}
export type KrutSection=NonNullable<ReturnType<typeof krutSections>>[number]

export function krutRidge({top,depth,front}:KrutSection,length:number){
  const a=front===9?.48:.32,b=length-(front===11?2.12:.44)
  const e=top+.065,m=-depth/2,h=e+2.42,d=-depth+.21
  return {a,b,e,m,h,d}
}

export function krutWall(parts:KrutSection[],part:KrutSection,i:number){
  const index=part.indices[i],next=part.indices[(i+1)%part.indices.length]
  const joint=(index===2&&next===10)||(index===3&&next===8)
  const shared=(index===10&&next===2)||(index===8&&next===3)
  if(shared)return
  const low=joint?parts[index===2?0:1].top:part.bottom
  const kind=joint?'party':index===11||index===9||index===7?'front':
    index===1||index===3||index===5?'stair':index===0||index===6?'end':
      index===2?'side':'return'
  return {index,kind,low}
}
