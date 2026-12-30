import * as T from 'three'
import type {Room} from './plan.ts'
import {hallScene} from './hall.ts'
import {shopScene} from './shop.ts'

// One room at a time, built at the threshold and thrown away outside, so the
// street never pays for it.
export function indoorScene(scene:T.Scene){
  let shown:ReturnType<typeof hallScene>|ReturnType<typeof shopScene>|undefined
  function close(){
    if(!shown)return
    shown.group.removeFromParent()
    shown.group.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      o.geometry.dispose()
      const m=o.material as T.MeshBasicMaterial
      m.map?.dispose();m.dispose()
    })
    shown=undefined
  }
  return {
    open(room:Room,light:number,flat:number){
      close()
      shown=room.kind==='hall'?hallScene(room,light,flat):shopScene(room,light)
      const {door}=room
      shown.group.position.set(door.x,room.y,door.z)
      shown.group.rotation.y=Math.atan2(door.nx,door.nz)
      scene.add(shown.group)
    },
    close,
    stroke(){shown?.pet?.()},
    frame(dt:number){shown?.frame(dt)}
  }
}
