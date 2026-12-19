import type {detailFrame} from './detailPlay.ts'

// These two nodes have dated lift_gate tags. Other gate nodes retain their
// mapped or existing generic form until a matching source identifies them.
export const liftGates=new Map([
  ['osm/n3881938165',{post:2.48,length:3.95}],
  ['osm/n4366212136',{post:2.44,length:3.75}],
])

export function drawLiftGate(
  {block,rod,ground}:ReturnType<typeof detailFrame>,lod:number,
  {post,length}:{post:number;length:number}
){
  const y=ground(post,0)
  const arm=(t:number):[number,number,number]=>[post-.35*t,y+.91+length*t,0]
  block([post,y+.47,0],.31,.94,.28,0x676862)
  rod(arm(0),arm(1),.072,0xc5c1b3,.095)
  if(lod===0){
    for(const t of [.13,.36,.59,.82])rod(arm(t),arm(t+.085),.079,0x9b493b,.103)
  }
}
