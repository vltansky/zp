import type * as T from 'three'

// Borrow the near scans as the street crowd decodes them. Never request
// another GLB or duplicate its textures for the festival.
type Scan={geometry:T.BufferGeometry;map:T.Texture}
export const hostFaces=new Map<boolean,Scan>()
export function shareFace(name:string,geometry:T.BufferGeometry,map:T.Texture){
  if(name.startsWith('HSR0112'))hostFaces.set(false,{geometry,map})
  if(name.startsWith('HSR0042')||name.startsWith('HSR0040-Body-086'))hostFaces.set(true,{geometry,map})
}
