import {spillwayFlow,type DamCrossing,type spillwaySections} from './dniproHesPlan.ts'

// Repeat the shared edge so different gate states never interpolate across a pier.
export function mirrorStrip(run:DamCrossing,sections:ReturnType<typeof spillwaySections>,level:number){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[],flow:number[]=[],outward:number[]=[]
  for(let i=1;i<sections.length;i++){
    const start=xyz.length/3
    for(const [side,section] of [sections[i-1],sections[i]].entries()){
      const {s,toe}=section
      const [x,top,z]=run.pos(s,toe)
      const [a,,b]=run.pos(s,toe-1)
      for(const h of [0,1]){
        xyz.push(x,level+h*(top-level)*1.42,z)
        outward.push(a-x,b-z)
        uv.push(i-1+side,h)
        flow.push(Number(!!spillwayFlow(i)))
      }
    }
    idx.push(start,start+1,start+2,start+2,start+1,start+3)
  }
  return {xyz,uv,idx,flow,outward}
}
