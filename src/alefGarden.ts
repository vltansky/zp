export {primaryTrees} from './edu/alefPrimaryPlan.ts'
import {primaryYard} from './edu/alefPrimaryYard.ts'
import {alefGoal,alefGoalAngle,alefGoalWidth} from './alefGrounds.ts'
import type {Cell,World} from './geography.ts'
import {size} from './grid.ts'
import {detailFrame} from './detailPlay.ts'
import type {Batch,Blocker} from './street.ts'

export function alefGarden(batch:Batch,w:World,c:Cell,lod:number,blocks:Blocker[]){
  primaryYard(batch,w,c,lod,blocks)
  const [x,z]=alefGoal
  if(c.i!==Math.floor(x/size)||c.j!==Math.floor(z/size))return
  const {rod,ground}=detailFrame(batch,alefGoal,alefGoalAngle,w.height)
  const half=alefGoalWidth/2,top=1.98
  const white=0xe4dfcf,red=0x9d413a
  for(const u of [-half,half]){
    const base=ground(u,0)
    // The goal stands clear of the tile seam, so its two posts can use the
    // owning tile's collision list at all detail levels.
    blocks.push([x+u*Math.cos(alefGoalAngle),z+u*Math.sin(alefGoalAngle),.055])
    const bands=lod===2?1:7
    for(let i=0;i<bands;i++){
      rod([u,base+(top-base)*i/bands,0],[u,base+(top-base)*(i+1)/bands,0],.08,i%2?white:red)
    }
    if(lod<2)rod([u,top,0],[u,ground(u,.83),.83],.035,0x797b70)
  }
  const bands=lod===2?1:9
  for(let i=0;i<bands;i++){
    rod([-half+alefGoalWidth*i/bands,top,0],[-half+alefGoalWidth*(i+1)/bands,top,0],.08,i%2?white:red)
  }
}
