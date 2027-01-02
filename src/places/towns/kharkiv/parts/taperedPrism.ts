import * as T from 'three'
import type {Point} from '../../../../types.ts'

/** A plan raised one metre, its top scaled by `taper` about the origin. */
export function taperedPrism(ring:readonly Point[],taper:number){
  const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)))
  const body=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).rotateX(-Math.PI/2)
  const at=body.attributes.position
  for(let i=0;i<at.count;i++)if(at.getY(i)>.5)at.setXYZ(i,at.getX(i)*taper,1,at.getZ(i)*taper)
  body.computeVertexNormals()
  return body
}
