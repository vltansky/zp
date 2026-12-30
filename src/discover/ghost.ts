import type {Scene} from 'three'
import {bestTime} from '../bestTime.ts'
import {telemetry} from '../telemetry.ts'
import type {Atlas} from '../map.ts'
import type {Player} from '../motion.ts'
import type {shape as make} from './ghostShape.ts'
import {Trace,forget,load,save,spotAt,type Spot} from './trace.ts'

type Shape=ReturnType<typeof make>
// Your own best run on a timed route, drawn as a pale car or walker that never
// touches anything. Every route with a clock gets one, old and new.
export function ghostRunner(scene:Scene,atlas:Atlas,p:Player){
  let run:Atlas['timed'],trace=new Trace(),before:number|undefined,path:Spot[]|undefined,shape:Shape|undefined
  const shapes=new Map<boolean,Promise<Shape>>()
  function hide(){if(shape)scene.remove(shape);shape=undefined}
  function finish(){
    if(!run)return
    const best=bestTime(run.route)
    // The clock writes a record only at the finish line.
    if(best!==undefined&&best!==before&&Math.abs(best-run.elapsed)<.01){
      if(trace.whole)save(run.route,trace.pack(p))
      else forget(run.route)
    }
  }
  function start(next:NonNullable<Atlas['timed']>){
    trace=new Trace();before=bestTime(next.route);path=before===undefined?undefined:load(next.route)
    if(!path)return
    const {drive}=next
    if(!shapes.has(drive))shapes.set(drive,import('./ghostShape.ts').then(m=>m.shape(drive)))
    void shapes.get(drive)!.then(s=>{if(run===next){shape=s;s.visible=false;scene.add(s);telemetry?.used('route','ghost')}})
      .catch(error=>{shapes.delete(drive);telemetry?.fault('ghost',error)})// Offline: the clock runs without it.
  }
  return {
    frame(){
      if(atlas.timed!==run){
        finish();hide()
        run=atlas.timed
        if(run)start(run)
      }
      if(!run)return
      trace.add(run.elapsed,p)
      if(!shape||!path)return
      const at=spotAt(path,run.elapsed,before!)
      const gap=at?Math.hypot(p.x-at.x,p.z-at.z):0
      // Too close it would cover the road, too far it is a dot.
      shape.visible=!!at&&gap>1.5&&gap<220
      if(!at||!shape.visible)return
      shape.position.set(at.x,at.y,at.z)
      shape.rotation.y=-at.yaw
      shape.material.opacity=Math.min(.5,(gap-1.5)*.12)
    }
  }
}
