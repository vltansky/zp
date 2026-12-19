import {round} from './detailPlay.ts'
import {size} from './grid.ts'
import {myru18Planters} from './quarter19.ts'
import type {Cell,World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'

export function drawDamYardsMyruPlanters(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  for(const [x,z] of myru18Planters){
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    const y=w.height(x,z),stone=0xa69d86
    batch.block(x,y+.061,z,1.08,.144,1.08,0x837d6d,Math.PI/8,round)
    batch.block(x,y+.204,z,.97,.27,.97,stone,Math.PI/8,round)
    batch.block(x,y+.343,z,.79,.023,.79,0x574d3d,Math.PI/8,round)
    for(let side=0;side<8;side++){
      const a=side*Math.PI/4,u=x+Math.sin(a)*.47,v=z+Math.cos(a)*.47
      batch.block(u,y+.356,v,.409,.065,.104,0xb0a690,a)
      if(lod===0)batch.block(u,y+.215,v,.267,.143,.027,0x746f62,a)
    }
    blocks.push([x,z,.55])
  }
}
