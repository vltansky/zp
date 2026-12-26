import * as T from 'three'

/** Scenery that moves by itself. It is built with its landmark but stands apart
 * from it: landmarks are frozen, merged and keep their shadow between frames. */
export interface Mover{root:T.Object3D;at:readonly [x:number,z:number];reach:number
  frame:(dt:number,seconds:number,viewer:{x:number;z:number},hour:number)=>void}
const movers:Mover[]=[]
export const stage=new T.Group()
stage.name='Moving scenery'
export const addMover=(m:Mover)=>{movers.push(m);stage.add(m.root)}
export function moveScenery(dt:number,seconds:number,viewer:{x:number;z:number},hour:number,camera:{x:number;z:number}){
  for(const m of movers){
    m.root.visible=Math.hypot(camera.x-m.at[0],camera.z-m.at[1])<m.reach
    if(m.root.visible)m.frame(dt,seconds,viewer,hour)
  }
}
