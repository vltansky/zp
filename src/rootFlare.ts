import * as T from 'three'

// A single low-cost mesh shared by the surveyed trees and close-up courtyard
// stems. Concentrate the rings at grade and keep UV height in trunk space.
function flare(){
  const count=16
  const g=new T.CylinderGeometry(.391,.5,1,count,3,true)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    const row=Math.floor(i/(count+1)),k=i%count
    const a=k/count*Math.PI*2
    const lobe=.5+.32*Math.cos(5*a+.36)+.18*Math.sin(3*a+.54)
    const r=[.391,.465+.03*lobe,.49+.25*lobe,.57+.61*lobe][row]
    const y=[.5,-.16,-.35,-.5][row]
    p.setXYZ(i,r*Math.sin(a),y,r*Math.cos(a))
    uv.setY(i,y+.5)
  }
  g.computeVertexNormals()
  // The UV seam uses duplicated vertices. Average their normals so the
  // normal map does not expose a vertical line facing the sun.
  const n=g.getAttribute('normal')
  for(let i=0;i<p.count;i+=count+1){
    const v=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+count)).normalize()
    n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i+count,v.x,v.y,v.z)
  }
  return g
}
export const flaredTrunk=flare()
