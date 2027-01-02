import * as T from 'three'
import {globeLight,glow} from '../../../../lampGlow.ts'
import type {Site} from '../../../../landmarks.ts'

const globe=new T.SphereGeometry(.5,12,8),halo=new T.PlaneGeometry()
/** A white ball lamp that lights up at night. */
export function ball(s:Site,x:number,y:number,z:number,d:number){
  s.put(x,y,z,d,d,d,0xf3efe2,globe,globeLight)
  s.put(x,y,z,2,2,2,0xf3efe2,halo,glow)
}
