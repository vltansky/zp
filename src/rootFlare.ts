import * as T from 'three'

const count=16,levels=[.5,-.16,-.35,-.5]
// Ring vertex of the flare, row by row and column by column. The angle comes
// from the vertex's global index, so the lobes twist slightly between rows;
// the lime sleeve below reuses this to follow the same twist.
function flarePoint(row:number,column:number):[number,number,number]{
  const a=(row*(count+1)+column)%count/count*Math.PI*2
  const lobe=.5+.32*Math.cos(5*a+.36)+.18*Math.sin(3*a+.54)
  const r=[.391,.465+.03*lobe,.49+.25*lobe,.57+.61*lobe][row]
  return [r*Math.sin(a),levels[row],r*Math.cos(a)]
}

// A single low-cost mesh shared by the surveyed trees and close-up courtyard
// stems. Concentrate the rings at grade and keep UV height in trunk space.
function flare(){
  const g=new T.CylinderGeometry(.391,.5,1,count,3,true)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    const [x,y,z]=flarePoint(Math.floor(i/(count+1)),i%(count+1))
    p.setXYZ(i,x,y,z)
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

// Lime-washed lower trunks of yard trees near Sobornyi (docs/places/yard-lime.md).
// The sleeve repeats the flare's lower rows 4.5% wider, so bark never shows
// through the lime; it lives here because it must stay in step with flare().
const grow=1.045
function onFlare(y:number,column:number){
  const row=levels.findIndex((l,i)=>i>0&&y>=l)
  const lo=flarePoint(row,column),hi=flarePoint(row-1,column)
  const t=(y-lo[1])/(hi[1]-lo[1])
  return lo.map((v,i)=>v+(hi[i]-v)*t)
}
function sleeve(top:number){
  // Rings from the band top down to grade, keeping every flare ring between.
  const heights=[top,...levels.filter(l=>l<top)]
  const g=new T.CylinderGeometry(1,1,1,count,heights.length-1,true)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const [x,y,z]=onFlare(heights[Math.floor(i/(count+1))],i%(count+1))
    p.setXYZ(i,x*grow,y,z*grow)
  }
  g.computeVertexNormals()
  return g
}
const sleeves=new Map<number,T.BufferGeometry>()
// Bands of about 1.25 m above grade (the stem base sits 6% of its length
// below), whatever the stem length, quantised so one page shares a few
// geometries instead of one per tree.
export function limeBand(trunk:number){
  const top=-.5+Math.round(Math.min(.5,Math.max(.2,1.25/trunk+.06))*50)/50
  let g=sleeves.get(top)
  if(!g){g=sleeve(top);sleeves.set(top,g)}
  return g
}
export const lime=new T.MeshStandardMaterial({roughness:.98})
export const limeColor=0xdcd9cf
