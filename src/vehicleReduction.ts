import {MeshoptSimplifier} from './meshopt/simplifier.js'

export const lodReady=MeshoptSimplifier.ready
export type SurfaceData={indices:Uint32Array;positions:Float32Array;attributes:Float32Array}

export function reduceSurface({indices,positions,attributes}:SurfaceData,error:number){
  return MeshoptSimplifier.simplifyWithAttributes(indices,positions,3,attributes,5,[.5,.5,.5,1,1],null,0,error,['ErrorAbsolute','Permissive','Prune'])[0]
}
