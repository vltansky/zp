import {distance,nearest,type Cell} from './geography.ts'

// Sort before reserving drops so reversing the survey's door list cannot
// move a valve into a neighbouring canopy on a rebuilt page.
export function pipeRoute(w:number,entries:number[],seed:number){
  const drops:number[]=[]
  for(const x of entries.slice().sort((a,b)=>a-b)){
    const sign=seed%2?1:-1
    const drop=[x+1.49*sign,x-1.49*sign].find(u=>u>.4&&u<w-.4&&
      entries.every(a=>Math.abs(a-u)>1.35)&&drops.every(a=>Math.abs(a-u)>3))
    if(drop!==undefined)drops.push(drop)
  }
  return drops
}

export function railPattern(id:string){
  if(!id.startsWith('return/'))return 0
  const [,house,door]=id.split('/')
  return (Number(house)+Number(door)*3)&3
}

export function tyreSite(c:Pick<Cell,'walks'|'edges'>,x:number,z:number,blocked:boolean){
  return !blocked&&!c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.45)&&
    !c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.65)
}
