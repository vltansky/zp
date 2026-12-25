import * as T from 'three'

// Half widths up the pillar, read off photographs from the path (broad side,
// about 1:3) and along the cliff (narrow side, about 1:5.5).
const levels=[0,.12,.34,.55,.72,.86,.95,1]
const broad=[.45,.37,.29,.31,.36,.325,.25,.02],narrow=[.27,.225,.19,.205,.215,.185,.14,.02]
const stoneHeight=2.5
function between(values:readonly number[],h:number){
  let i=1
  while(i<levels.length-1&&levels[i]<h)i++
  const t=T.MathUtils.clamp((h-levels[i-1])/(levels[i]-levels[i-1]),0,1)
  return values[i-1]+(values[i]-values[i-1])*t*t*(3-2*t)
}

// A weathered slab without a face: slanted head, wide shoulders, a waist, a
// slight lean and one long fissure down its side.
// Deform coincident vertices identically to keep the split closed at the cap.
export function carvedStone(){
  const g=new T.SphereGeometry(1,52,56).toNonIndexed()
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=p.getY(i),z=p.getZ(i),h=T.MathUtils.clamp((v+1)/2,0,1)
    const side=Math.atan2(x,z),u=Math.sin(side),w=Math.cos(side)
    const pole=Math.min(1,Math.hypot(x,z)*3.2)
    // Fissure on the broad face, right of the middle.
    const groove=w>0?Math.exp(-((u-.34-.07*Math.sin(h*9))**2)*230)*T.MathUtils.smoothstep(h,.1,.25)*(1-T.MathUtils.smoothstep(h,.8,.93)):0
    const grit=.013*Math.sin(x*17+v*23)*Math.cos(z*19-v*11)+.008*Math.sin(v*61+x*29)
    const scale=pole*(1+grit*2.4-.17*groove)
    // Squarer than an ellipse, as split granite is.
    const box=(n:number)=>Math.sign(n)*Math.abs(n)**.82
    const lean=.11*h*h-.05*Math.sin(h*Math.PI)
    // Broken off at a slant, with a notch under the head on one side.
    const crown=.2*T.MathUtils.smoothstep(h,.72,1)*(.5+x*1.4)
    const notch=1-.24*Math.exp(-((h-.7)**2)*620)*T.MathUtils.smoothstep(-u,.1,.8)
    p.setXYZ(i,box(u)*notch*between(broad,h)*scale+lean+.02*Math.sin(h*7),h*stoneHeight-crown,box(w)*between(narrow,h)*scale-.06*h)
  }
  g.computeVertexNormals()
  return g
}
