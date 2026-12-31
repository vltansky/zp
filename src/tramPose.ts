import * as T from 'three'
import type {Tram} from './trams.ts'

const ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3(),up=new T.Vector3(0,1,0)
// Body pose: centred between the bogie pivots at their mean rail height,
// +X from the rear pivot to the front one.
export function tramPose(out:T.Matrix4,t:Tram,front:number,rear:number){
  ax.set(t.front.x-t.rear.x,front-rear,t.front.z-t.rear.z).normalize()
  az.crossVectors(ax,up).normalize();ay.crossVectors(az,ax)
  return out.makeBasis(ax,ay,az).setPosition(t.x,(front+rear)/2,t.z)
}
