import * as T from 'three'

// A chipped shaft with a recessed brow, nose and a long off-centre fissure.
// Deform coincident vertices identically to keep the split closed at the cap.
export function carvedStone(){
  const g=new T.SphereGeometry(1,52,56).toNonIndexed()
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=p.getY(i),z=p.getZ(i),h=(v+1)/2
    const side=Math.atan2(x,z),u=Math.sin(side)
    const width=.31+.16*(1-h)**4+.023*Math.sin(14*h)
    const shoulder=T.MathUtils.clamp((h-.82)/.18,0,1)
    const cap=Math.min(Math.sqrt(1-shoulder**2),Math.sqrt(h*38))
    const groove=Math.exp(-((u+.33+.06*Math.sin(h*12))**2)*185)
    const bump=(a:number,b:number)=>Math.exp(-(((h-a)/b)**2))
    const relief=.09*bump(.862,.048)*Math.exp(-u*u*32)+.021*bump(.906,.018)*Math.exp(-u*u*4)
      -.041*bump(.878,.018)+.022*bump(.821,.009)-.052*groove
    const grit=.011*Math.sin(x*31+z*16)*Math.cos(v*37+z*4)
    const r=cap*(width+grit+Math.max(0,Math.cos(side))*relief)
    p.setXYZ(i,u*r+.029*Math.sin(h*5),h*2.17,Math.cos(side)*r*.87)
  }
  g.computeVertexNormals()
  return g
}
