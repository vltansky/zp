import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// Keep wells closed on the cabin side without covering the tyres.
// Door steps align with the planted foot targets in boarding.ts.
export function lining(coach:boolean){
  const boxes:T.BufferGeometry[]=[]
  function box(x:number,y:number,z:number,w:number,h:number,d:number){
    boxes.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
  }
  const length=coach?6.98:5.51
  box(0,coach?.65:.568,0,length,.08,coach?1.6:1.48)
  for(const axle of coach?[2.17,-1.35]:[1.78,-1.78])for(const sign of [-1,1]){
    box(axle,.65,sign*.716,1,.68,.058)
    // The nose of the vans narrows ahead of the wheel: keep the shelf inside.
    box(axle,.966,sign*(coach?.91:.796),coach?1:.9,.065,coach?.395:.23)
  }
  box(coach?3.205:1.78,coach?1.401:1.198,coach?-.32:0,.343,.2,coach?1.18:1.52)
  const geometry=mergeGeometries(boxes)
  for(const b of boxes)b.dispose()
  return geometry
}
