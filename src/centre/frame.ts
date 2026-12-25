import type {Point} from '../types.ts'

/** A local frame: s runs along `u`, t along the normal on its right, looking from above. */
export const frame=([x,z]:Point,u:Point)=>(s:number,t:number):Point=>[x+s*u[0]-t*u[1],z+s*u[1]+t*u[0]]
/** A streamed group of meshes. */
export interface Region {id:string;points:readonly Point[];margin:number}
