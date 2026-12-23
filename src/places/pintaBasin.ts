import * as T from 'three'
import type {Site} from '../landmarks.ts'
import {fountainRadius as r,yawU} from '../pintaPlan.ts'

// Turned stone profiles traced from the winter photograph in ZaBor.
// The lower pool has a recessed water plane, the two cups stay dry.
function turn(points:number[][]){
  return new T.LatheGeometry(points.map(([radius,y])=>new T.Vector2(radius,y)),48)
}
const rim=turn([[r-.12,.13],[r-.12,.19],[r,.2],[r,.27],[r-.045,.3],
  [r-.045,.43],[r+.04,.46],[r+.04,.53],[r,.56],[r-.19,.56],[r-.21,.52],[r-.21,.32]])
const spindle=turn([[.36,.32],[.36,.49],[.32,.54],[.27,.56],[.27,.63],
  [.18,.75],[.16,.86],[.25,1.09],[.25,1.18],[.2,1.23],[.16,1.24],[.14,1.46],
  [.23,1.53],[.24,1.6],[.18,1.67],[.13,1.88],[.11,2.13],[.16,2.22],[.1,2.34],[0,2.39]])
const cup=turn([[.13,-.3],[.31,-.26],[.47,-.17],[.54,-.08],[.61,-.07],
  [.63,-.025],[.61,0],[.54,0],[.5,-.07],[.38,-.14],[.13,-.2]])

export function pintaBasin(b:Site,x:number,y:number,z:number,stone:T.Material,water:T.Material,drum:T.BufferGeometry){
  b.at(x,y,z,yawU)
  const size=r*2
  b.put(0,-.13,0,size+1,.42,size+1,0x8c8172,undefined,stone)
  b.put(0,.12,0,size+.53,.14,size+.53,0xb7a994,undefined,stone)
  b.put(0,.27,0,size-.2,.17,size-.2,0x756f61,drum,stone)
  b.put(0,.378,0,size-.4,.04,size-.4,0x425557,drum,water)
  b.put(0,0,0,1,1,1,0xc4b59e,rim,stone)
  b.put(0,0,0,1,1,1,0xad9e84,spindle,stone)
  b.put(0,1.78,0,1,1,1,0xcabb9e,cup,stone)
  b.put(0,2.24,0,.57,.61,.57,0xcabb9e,cup,stone)
}
