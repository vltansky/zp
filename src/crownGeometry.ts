import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {flaredTrunk} from './rootFlare.ts'

type Band=[v:number,left:number,right:number]

// Inscribe the alpha-tested silhouettes in three strips. Widths are distances
// from the trunk fitted to 512 px alpha > 71, padded for linear filtering.
// Identical UV and position outlines keep the depth pass in sync with color.
function card(base:number,bands:Band[]){
  const g=new T.PlaneGeometry(1,1,1,bands.length-1)
  const uv=g.getAttribute('uv'),p=g.getAttribute('position')
  const bottom=bands[0][0],top=bands.at(-1)![0]
  for(const [row,[v,left,right]] of bands.entries()){
    const i=(bands.length-1-row)*2
    const y=base+(1-base)*(v-bottom)/(top-bottom)-.48
    p.setXY(i,-left,y);p.setXY(i+1,right,y)
    uv.setXY(i,.5-left,v);uv.setXY(i+1,.5+right,v)
  }
  // Shared attribute, not per instance. Negative values above the lower
  // 6.4% keep the taper independent of the number of silhouette strips.
  const foot=Array.from({length:p.count},(_,i)=>1-(p.getY(i)-p.getY(p.count-1))/.064)
  g.setAttribute('crownFoot',new T.Float32BufferAttribute(foot,1))
  g.name='survey-crown'
  return g
}

// Match the order of foliage.leaves and Species in treeSurvey.ts. The mesh starts inside a separate stem,
// even in distant tiles. Every tip uses the same survey height convention.
export const canopyCards=[
  card(.135,[[.048,.13,.39],[.19,.49,.5],[.43,.5,.48],[.71,.28,.16]]),
  card(.259,[[.255,.11,.29],[.44,.45,.39],[.76,.39,.41],[1,.06,.06]]),
  card(.171,[[.109,.27,.48],[.24,.45,.49],[.48,.5,.5],[.865,.13,.085]]),
  card(.14,[[.056,.38,.3],[.166,.5,.5],[.27,.49,.5],[.799,.13,.18]]),
  card(.125,[[.116,.14,.14],[.33,.31,.3],[.72,.25,.23],[.95,.07,.1]]),
  // Local species baked by data/crowns/bake.mjs; bands from its bands.json.
  // Horse chestnut, white acacia, maple, Siberian elm, pyramidal poplar,
  // silver birch, white mulberry.
  card(.2,[[.21,.3,.34],[.424,.36,.43],[.652,.36,.46],[.923,.19,.19]]),
  card(.2,[[.173,.35,.45],[.4,.39,.49],[.643,.39,.49],[.931,.25,.25]]),
  card(.17,[[.144,.43,.42],[.341,.47,.43],[.552,.47,.43],[.802,.12,.12]]),
  card(.16,[[.101,.24,.31],[.278,.3,.48],[.467,.3,.48],[.692,.16,.16]]),
  card(.12,[[.183,.06,.08],[.417,.08,.09],[.667,.08,.09],[.964,.05,.05]]),
  card(.17,[[.159,.17,.39],[.395,.33,.39],[.647,.33,.46],[.946,.39,.39]]),
  card(.14,[[.12,.44,.44],[.357,.47,.45],[.611,.47,.45],[.911,.2,.2]])
]

// Bake each fork into the shared stem. A separate instance batch for the
// boughs costs another draw per streamed tile in both shadow and color passes.
const up=new T.Vector3(0,1,0)
const limbs=[0,1,2].map(j=>{
  const angle=j*2.399,reach=3.2+j*.52
  const start=.15+j*.075,aspect=.35/.03
  const d=new T.Vector3(reach*Math.cos(angle),(.71-start)*aspect,reach*Math.sin(angle))
  const bough=new T.CylinderGeometry(.066,.238,d.length(),5,1,true)
  bough.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.clone().normalize()))
  return bough.scale(1,1/aspect,1).translate(d.x*.5,start+d.y*.5/aspect,d.z*.5)
})
// Broadleaf stems narrow toward the fork: about 0.65 of the girth just above
// the root flare, as on the boulevard lindens and chestnuts. The shared flare
// stays a near-cylinder for conifers, poplars and the lime sleeve, which
// follows flaredTrunk's rows; only the top ring moves, so the sleeve (below
// 1.25 m) still covers the bark. Shading follows the cone, seam kept smooth.
function taper(g:T.BufferGeometry,top:number){
  const t=g.clone(),p=t.getAttribute('position')
  for(let i=0;i<p.count;i++)if(p.getY(i)>.49){p.setX(i,p.getX(i)*top);p.setZ(i,p.getZ(i)*top)}
  t.computeVertexNormals()
  const n=t.getAttribute('normal'),ring=p.count/4,a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<p.count;i+=ring){
    a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,i+ring-1)).normalize()
    n.setXYZ(i,a.x,a.y,a.z);n.setXYZ(i+ring-1,a.x,a.y,a.z)
  }
  return t
}
export const forkedStem=mergeGeometries([taper(flaredTrunk,.77),...limbs])
